const vscode = require('vscode');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const os = require('os');

let outputChannel = null;

function log(msg) {
    if (!outputChannel) {
        outputChannel = vscode.window.createOutputChannel('ErrorSound');
    }
    outputChannel.appendLine(`[${new Date().toISOString()}] ${msg}`);
}

function playSound(soundPath) {
    const script = [
        `Add-Type -AssemblyName presentationCore`,
        `$player = New-Object System.Windows.Media.MediaPlayer`,
        `$uri = [uri]("file:///" + "${soundPath.replace(/\\/g, '/')}".Replace("\\","/"))`,
        `$player.Open($uri)`,
        `$player.Volume = 1.0`,
        `$player.Play()`,
        `Start-Sleep -Seconds 5`,
        `$player.Stop()`,
        `$player.Close()`,
    ].join('\r\n');

    const tmpDir = os.tmpdir();
    const scriptPath = path.join(tmpDir, 'errorsound_play.ps1');
    fs.writeFileSync(scriptPath, script, 'utf8');

    log(`▶ Playing sound: ${soundPath}`);
    log(`  Script: ${scriptPath}`);

    exec(
        `powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${scriptPath}"`,
        (err, stdout, stderr) => {
            if (err) {
                log(`❌ Error playing sound: ${err.message}`);
                log(`   stderr: ${stderr}`);
                vscode.window.showErrorMessage(`[ErrorSound] Could not play: ${err.message}`);
            } else {
                log(`✅ Sound played successfully`);
            }
        }
    );
}

function activate(context) {
    outputChannel = vscode.window.createOutputChannel('ErrorSound');
    context.subscriptions.push(outputChannel);

    const soundPath = path.join(context.extensionPath, 'media', 'error.mp3');
    log(`ErrorSound activated! Sound file: ${soundPath}`);
    log(`Sound file exists: ${fs.existsSync(soundPath)}`);

    if (!fs.existsSync(soundPath)) {
        vscode.window.showWarningMessage(`⚠️ ErrorSound: media/error.mp3 not found!`);
        return;
    }

    vscode.window.showInformationMessage(`✅ ErrorSound activated! 🔊`);

    // ── Manual test command ─────────────────────────────────────────────────
    const testCmd = vscode.commands.registerCommand('errorSound.test', () => {
        log('🧪 Manual test triggered');
        vscode.window.showInformationMessage('🔊 Playing test sound...');
        playSound(soundPath);
    });
    context.subscriptions.push(testCmd);

    // ── DEBOUNCE GUARD ──────────────────────────────────────────────────────
    let lastPlayed = 0;
    const DEBOUNCE_MS = 3000;

    function tryPlay(reason) {
        const now = Date.now();
        if (now - lastPlayed > DEBOUNCE_MS) {
            lastPlayed = now;
            log(`🚨 Playing sound — reason: ${reason}`);
            playSound(soundPath);
        } else {
            log(`⏳ Debounced (${now - lastPlayed}ms since last play)`);
        }
    }

    // ── METHOD 1: Shell Integration exit code (most reliable) ───────────────
    // Works when VS Code shell integration is enabled (default in newer VS Code)
    try {
        if (vscode.window.onDidEndTerminalShellExecution) {
            const shellExecDisposable = vscode.window.onDidEndTerminalShellExecution(event => {
                const exitCode = event.exitCode;
                log(`🐚 Shell exec ended — exit code: ${exitCode}`);
                if (exitCode !== undefined && exitCode !== 0) {
                    tryPlay(`non-zero exit code (${exitCode})`);
                }
            });
            context.subscriptions.push(shellExecDisposable);
            log('✅ Shell integration listener registered');
        } else {
            log('⚠️ onDidEndTerminalShellExecution not available — relying on keyword fallback only');
        }
    } catch (e) {
        log(`⚠️ Shell integration listener failed to register: ${e.message}`);
    }

    // ── METHOD 2: Keyword scanning (fallback for all terminal output) ────────
    // Catches errors even when shell integration is off
    const errorPatterns = [
        /\bnpm ERR!\b/,
        /\berror TS\d+\b/i,
        /\bSyntaxError\b/,
        /\bReferenceError\b/,
        /\bTypeError\b/,
        /\bRangeError\b/,
        /\bCannot find module\b/,
        /\bfailed with exit code\b/i,
        /\bERROR in\b/,
        /\bUncaughtException\b/,
        /\bUnhandledPromiseRejection\b/,
        /\bERROR\b/,          // generic ERROR keyword
        /\bFATAL\b/i,         // fatal errors
        /\bfailed\b/i,        // "build failed", "test failed", etc.
        /\bException\b/,      // Java/C# exceptions
        /\bTraceback\b/,      // Python tracebacks
        /\bPermission denied\b/i,
        /\bcommand not found\b/i,
        /\bERR_/,             // Node.js error codes like ERR_MODULE_NOT_FOUND
    ];

    try {
        const termWriteDisposable = vscode.window.onDidWriteTerminalData(event => {
            const data = event.data;
            const matched = errorPatterns.find(p => p.test(data));
            if (matched) {
                log(`📝 Keyword match: ${matched} in terminal data`);
                tryPlay(`keyword match: ${matched}`);
            }
        });
        context.subscriptions.push(termWriteDisposable);
        log('✅ Terminal data keyword listener registered');
    } catch (e) {
        log(`⚠️ Terminal data listener failed to register: ${e.message}`);
    }
}

function deactivate() {
    if (outputChannel) {
        outputChannel.dispose();
    }
}

module.exports = {
    activate,
    deactivate
};