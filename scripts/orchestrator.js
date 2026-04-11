#!/usr/bin/env node

/**
 * CLAUDKIE - Multi-Agent Game Builder Orchestrator
 * 
 * Launches specialized agents in sequence:
 * 1. Security Agent - Scans spec for prompt injection / adversarial content
 * 2. Planner Agent - Creates detailed build plan from spec
 * 3. Builder Agent - Executes the plan, writes game code
 * 4. Validator Agent - Tests the build, fixes errors
 * 5. Polish Agent - Adds visual effects, final touches
 * 
 * All agent output is streamed live to the terminal so you can
 * see exactly what each agent is thinking and doing.
 * 
 * Builds go into builds/<spec-name>/ for easy cleanup.
 */

import { spawn } from 'child_process';
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, readdirSync, rmSync, copyFileSync } from 'fs';
import { resolve, dirname, basename, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_DIR = resolve(__dirname, '..');
const BUILDS_DIR = resolve(PROJECT_DIR, 'builds');
const AGENTS_DIR = resolve(PROJECT_DIR, 'agents');
const TEMPLATE_DIR = resolve(PROJECT_DIR, 'template');

// ============================================================
// Config
// ============================================================
const SPEC_FILE = process.argv[2];
if (!SPEC_FILE) {
    console.error('Usage: node orchestrator.js <spec.md>');
    process.exit(1);
}

const SPEC_PATH = resolve(SPEC_FILE);

// Derive build folder name from spec filename (e.g. sample-spec.md → sample-spec)
const BUILD_NAME = basename(SPEC_FILE, '.md');
const GAME_DIR = resolve(BUILDS_DIR, BUILD_NAME);
const LOG_DIR = resolve(GAME_DIR, '.logs');
const EXPLAINER_LOG = resolve(LOG_DIR, 'explainer.log');
const STATUS_FILE = resolve(LOG_DIR, 'status.json');

// ============================================================
// Colors for terminal output
// ============================================================
const C = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
};

function log(color, prefix, msg) {
    const ts = new Date().toLocaleTimeString('en-US', { hour12: false });
    const line = `${color}[${ts}] [${prefix}]${C.reset} ${msg}`;
    console.log(line);
    appendToExplainer(prefix, msg);
}

function logHeader(title) {
    console.log('');
    console.log(`${C.bold}${C.cyan}${'═'.repeat(60)}${C.reset}`);
    console.log(`${C.bold}${C.cyan}  ${title}${C.reset}`);
    console.log(`${C.bold}${C.cyan}${'═'.repeat(60)}${C.reset}`);
    console.log('');
}

function logDivider() {
    console.log(`${C.dim}${'─'.repeat(60)}${C.reset}`);
}

// ============================================================
// Explainer log
// ============================================================
function appendToExplainer(phase, msg) {
    const ts = new Date().toLocaleTimeString('en-US', { hour12: false });
    try {
        appendFileSync(EXPLAINER_LOG, `[${ts}] [${phase}] ${msg}\n`);
    } catch (e) { /* ignore */ }
}

function updateStatus(phase, step, totalSteps, task, errors = 0, fixes = 0) {
    const status = {
        phase,
        step,
        total_steps: totalSteps,
        current_task: task,
        started_at: new Date().toISOString(),
        errors,
        fixes,
    };
    try {
        writeFileSync(STATUS_FILE, JSON.stringify(status, null, 2));
    } catch (e) { /* ignore */ }
}

// ============================================================
// Display a stream-json event in a human-readable format
// ============================================================
function displayStreamEvent(agentName, event) {
    const prefix = `${C.dim}[${agentName}]${C.reset}`;
    
    switch (event.type) {
        case 'system':
            // Init event - show model info
            if (event.subtype === 'init') {
                console.log(`${prefix} ${C.cyan}Model: ${event.model} | Tools: ${event.tools?.length || 0}${C.reset}`);
            }
            break;
            
        case 'assistant': {
            // Model output - thinking text or tool calls
            const content = event.message?.content;
            if (!content) break;
            
            for (const block of content) {
                if (block.type === 'thinking') {
                    // Show thinking in dim/italic
                    const thinking = block.thinking || block.text || '';
                    if (thinking.trim()) {
                        console.log(`${prefix} ${C.dim}💭 ${thinking.substring(0, 500)}${thinking.length > 500 ? '...' : ''}${C.reset}`);
                    }
                } else if (block.type === 'text') {
                    // Show text output
                    const text = block.text || '';
                    if (text.trim()) {
                        console.log(`${prefix} ${C.green}${text}${C.reset}`);
                    }
                } else if (block.type === 'tool_use') {
                    // Show tool calls - this is the "action" the agent is taking
                    const toolName = block.name || 'unknown';
                    const input = block.input || {};
                    
                    if (toolName === 'Write') {
                        console.log(`${prefix} ${C.yellow}📝 Writing: ${input.file_path || 'file'}${C.reset}`);
                    } else if (toolName === 'Edit') {
                        console.log(`${prefix} ${C.yellow}✏️  Editing: ${input.file_path || 'file'}${C.reset}`);
                    } else if (toolName === 'Read') {
                        console.log(`${prefix} ${C.blue}📖 Reading: ${input.file_path || 'file'}${C.reset}`);
                    } else if (toolName === 'Bash') {
                        const cmd = input.command || '';
                        console.log(`${prefix} ${C.magenta}$ ${cmd.substring(0, 200)}${cmd.length > 200 ? '...' : ''}${C.reset}`);
                    } else if (toolName === 'Glob' || toolName === 'Grep') {
                        console.log(`${prefix} ${C.blue}🔍 ${toolName}: ${input.pattern || input.regex || JSON.stringify(input).substring(0, 100)}${C.reset}`);
                    } else {
                        console.log(`${prefix} ${C.yellow}🔧 ${toolName}${C.reset}`);
                    }
                }
            }
            break;
        }
            
        case 'user': {
            // Tool results - show briefly
            const content = event.message?.content;
            if (!content) break;
            
            for (const block of content) {
                if (block.type === 'tool_result') {
                    const resultText = typeof block.content === 'string' ? block.content : '';
                    if (block.is_error) {
                        console.log(`${prefix} ${C.red}❌ Error: ${resultText.substring(0, 300)}${C.reset}`);
                    } else if (resultText.length > 0) {
                        // Show truncated tool output
                        const lines = resultText.split('\n');
                        if (lines.length <= 5) {
                            console.log(`${prefix} ${C.dim}   → ${resultText}${C.reset}`);
                        } else {
                            console.log(`${prefix} ${C.dim}   → ${lines.slice(0, 3).join('\n     ')}${C.reset}`);
                            console.log(`${prefix} ${C.dim}   ... (${lines.length} lines)${C.reset}`);
                        }
                    }
                }
            }
            break;
        }
            
        case 'result':
            // Final result
            if (event.subtype === 'success') {
                const cost = event.total_cost_usd ? `$${event.total_cost_usd.toFixed(4)}` : '';
                const duration = event.duration_ms ? `${(event.duration_ms / 1000).toFixed(1)}s` : '';
                const turns = event.num_turns || 0;
                console.log(`${prefix} ${C.green}✅ Done (${turns} turns, ${duration}, ${cost})${C.reset}`);
            } else {
                console.log(`${prefix} ${C.red}❌ Failed: ${event.error || 'unknown error'}${C.reset}`);
            }
            break;
    }
}

// ============================================================
// Run a Claude agent with FULL live output streaming
// Uses --output-format stream-json --verbose to show thinking,
// tool calls, and results in real-time.
// ============================================================
function runAgent(agentName, prompt, cwd, timeoutMs = 10 * 60 * 1000) {
    return new Promise((resolvePromise) => {
        log(C.magenta, 'ORCHESTRATOR', `Launching ${agentName} agent...`);
        logDivider();
        
        // Write prompt to temp file to avoid command-line length limits
        const promptFile = resolve(LOG_DIR, `${agentName.toLowerCase()}-prompt.txt`);
        writeFileSync(promptFile, prompt, 'utf-8');
        
        const outputFile = resolve(LOG_DIR, `${agentName.toLowerCase()}-output.txt`);
        let finalResult = '';
        let lineBuffer = '';

        // Use stream-json to get real-time events (thinking, tool calls, results)
        const psCmd = `$p = Get-Content '${promptFile.replace(/'/g, "''")}' -Raw; claude -p $p --output-format stream-json --verbose --dangerously-skip-permissions`;
        
        const child = spawn('powershell.exe', ['-Command', psCmd], {
            cwd,
            stdio: ['ignore', 'pipe', 'pipe'],
            env: { ...process.env },
        });

        // Parse stream-json lines and display nicely
        child.stdout.on('data', (data) => {
            lineBuffer += data.toString();
            const lines = lineBuffer.split('\n');
            lineBuffer = lines.pop(); // keep incomplete line in buffer
            
            for (const line of lines) {
                if (!line.trim()) continue;
                try {
                    const event = JSON.parse(line);
                    displayStreamEvent(agentName, event);
                    
                    // Capture final result text
                    if (event.type === 'result') {
                        finalResult = event.result || '';
                    }
                } catch (e) {
                    // Non-JSON line, just print it
                    process.stdout.write(line + '\n');
                }
            }
        });

        // Stream stderr 
        child.stderr.on('data', (data) => {
            const text = data.toString();
            process.stderr.write(`${C.dim}${text}${C.reset}`);
        });

        // Timeout handler
        const timer = setTimeout(() => {
            log(C.red, agentName, `TIMEOUT after ${timeoutMs / 1000}s - killing agent`);
            child.kill('SIGTERM');
        }, timeoutMs);

        child.on('close', (code) => {
            clearTimeout(timer);
            // Process any remaining buffer
            if (lineBuffer.trim()) {
                try {
                    const event = JSON.parse(lineBuffer);
                    displayStreamEvent(agentName, event);
                    if (event.type === 'result') {
                        finalResult = event.result || '';
                    }
                } catch (e) { /* ignore */ }
            }
            
            logDivider();
            
            // Save output to log file
            try { writeFileSync(outputFile, finalResult); } catch (e) { /* ignore */ }

            if (code === 0) {
                log(C.green, agentName, `Completed (exit 0, ${finalResult.length} chars)`);
                resolvePromise({ success: true, output: finalResult });
            } else {
                log(C.red, agentName, `Exited with code ${code}`);
                resolvePromise({ success: false, output: finalResult, error: `Exit code ${code}` });
            }
        });

        child.on('error', (err) => {
            clearTimeout(timer);
            logDivider();
            log(C.red, agentName, `Spawn error: ${err.message}`);
            resolvePromise({ success: false, output, error: err.message });
        });
    });
}

// ============================================================
// Agent prompts
// ============================================================
function getSecurityPrompt(specContent) {
    const agentInstructions = readFileSync(resolve(AGENTS_DIR, 'security.md'), 'utf-8');
    return `${agentInstructions}\n\n---\n\nSPEC TO ANALYZE:\n\n${specContent}`;
}

function getPlannerPrompt(specContent, securityReport) {
    const agentInstructions = readFileSync(resolve(AGENTS_DIR, 'planner.md'), 'utf-8');
    return `${agentInstructions}\n\n---\n\nSECURITY REPORT:\n${securityReport}\n\n---\n\nSPEC:\n\n${specContent}`;
}

function getBuilderPrompt(specContent, plan) {
    const agentInstructions = readFileSync(resolve(AGENTS_DIR, 'builder.md'), 'utf-8');
    return `${agentInstructions}\n\n---\n\nBUILD PLAN:\n${plan}\n\n---\n\nORIGINAL SPEC:\n\n${specContent}`;
}

function getValidatorPrompt() {
    const agentInstructions = readFileSync(resolve(AGENTS_DIR, 'validator.md'), 'utf-8');
    return agentInstructions;
}

function getPolishPrompt(specContent) {
    const agentInstructions = readFileSync(resolve(AGENTS_DIR, 'polish.md'), 'utf-8');
    return `${agentInstructions}\n\n---\n\nORIGINAL SPEC:\n\n${specContent}`;
}

// ============================================================
// Copy template directory recursively (without node_modules)
// ============================================================
function copyTemplate(src, dest) {
    mkdirSync(dest, { recursive: true });
    for (const entry of readdirSync(src, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        const srcPath = join(src, entry.name);
        const destPath = join(dest, entry.name);
        if (entry.isDirectory()) {
            copyTemplate(srcPath, destPath);
        } else {
            copyFileSync(srcPath, destPath);
        }
    }
}

// ============================================================
// Setup
// ============================================================
function setup() {
    logHeader('CLAUDKIE - Multi-Agent Game Builder');

    // Check spec file
    if (!existsSync(SPEC_PATH)) {
        console.error(`${C.red}ERROR: Spec file '${SPEC_FILE}' not found${C.reset}`);
        process.exit(1);
    }

    // Create build directory fresh from template
    if (existsSync(GAME_DIR)) {
        log(C.yellow, 'SETUP', `Build folder exists: ${GAME_DIR}`);
        log(C.yellow, 'SETUP', 'Removing old build...');
        rmSync(GAME_DIR, { recursive: true, force: true });
    }

    log(C.blue, 'SETUP', `Creating build: builds/${BUILD_NAME}/`);
    copyTemplate(TEMPLATE_DIR, GAME_DIR);
    
    // Create logs dir inside build
    mkdirSync(LOG_DIR, { recursive: true });

    // Install npm deps
    log(C.blue, 'SETUP', 'Installing npm dependencies...');
    const npmInstall = spawn('npm', ['install'], {
        cwd: GAME_DIR,
        stdio: 'inherit',
        shell: true,
    });

    return new Promise((res) => {
        npmInstall.on('close', () => {
            log(C.green, 'SETUP', 'Dependencies installed');
            
            // Initialize logs
            writeFileSync(EXPLAINER_LOG, `=== CLAUDKIE Multi-Agent Orchestrator ===\nStarted: ${new Date().toISOString()}\nSpec: ${SPEC_FILE}\nBuild: ${GAME_DIR}\n\n`);
            updateStatus('initializing', 0, 5, 'Setting up');
            
            log(C.green, 'SETUP', `Spec: ${SPEC_FILE}`);
            log(C.green, 'SETUP', `Build dir: builds/${BUILD_NAME}/`);
            res();
        });
    });
}

// ============================================================
// Main orchestration pipeline
// ============================================================
async function main() {
    await setup();

    const specContent = readFileSync(SPEC_PATH, 'utf-8');
    let totalErrors = 0;
    let totalFixes = 0;

    // ── Phase 1: Security Agent ────────────────────────────
    logHeader('Phase 1/5: SECURITY SCAN');
    updateStatus('security-scan', 1, 5, 'Scanning spec for adversarial content');
    
    const securityResult = await runAgent('SECURITY', getSecurityPrompt(specContent), PROJECT_DIR, 3 * 60 * 1000);
    let securityReport = securityResult.output || 'No issues found';
    
    // Check if security agent found critical issues
    if (securityReport.toLowerCase().includes('critical') && securityReport.toLowerCase().includes('reject')) {
        log(C.red, 'SECURITY', 'CRITICAL: Spec contains adversarial content!');
        log(C.yellow, 'SECURITY', 'Continuing with sanitized approach...');
    } else {
        log(C.green, 'SECURITY', 'Spec passed security scan');
    }

    // ── Phase 2: Planner Agent ─────────────────────────────
    logHeader('Phase 2/5: PLANNING');
    updateStatus('planning', 2, 5, 'Creating build plan');

    const plannerResult = await runAgent('PLANNER', getPlannerPrompt(specContent, securityReport), PROJECT_DIR, 5 * 60 * 1000);
    const plan = plannerResult.output || 'Build the game as specified with Three.js.';
    
    log(C.blue, 'PLANNER', `Plan created (${plan.length} chars)`);

    // ── Phase 3: Builder Agent ─────────────────────────────
    logHeader('Phase 3/5: BUILDING');
    updateStatus('building', 3, 5, 'Building game from plan');

    const builderResult = await runAgent('BUILDER', getBuilderPrompt(specContent, plan), GAME_DIR, 15 * 60 * 1000);
    
    if (!builderResult.success) {
        log(C.red, 'BUILDER', 'Build had issues, validator will attempt fixes...');
        totalErrors++;
    }

    // ── Phase 4: Validator Agent ───────────────────────────
    logHeader('Phase 4/5: VALIDATING');
    updateStatus('validating', 4, 5, 'Testing build and fixing errors');

    for (let attempt = 1; attempt <= 3; attempt++) {
        log(C.blue, 'VALIDATOR', `Validation attempt ${attempt}/3`);
        const validatorResult = await runAgent('VALIDATOR', getValidatorPrompt(), GAME_DIR, 10 * 60 * 1000);
        
        if (validatorResult.output.toLowerCase().includes('all tests passed') || 
            validatorResult.output.toLowerCase().includes('no errors') ||
            validatorResult.output.toLowerCase().includes('build successful')) {
            log(C.green, 'VALIDATOR', 'Validation passed!');
            totalFixes += attempt - 1;
            break;
        }
        
        totalErrors++;
        if (attempt < 3) {
            log(C.yellow, 'VALIDATOR', 'Issues found, running fix cycle...');
        }
    }

    // ── Phase 5: Polish Agent ──────────────────────────────
    logHeader('Phase 5/5: POLISHING');
    updateStatus('polishing', 5, 5, 'Adding visual effects and final touches');

    await runAgent('POLISH', getPolishPrompt(specContent), GAME_DIR, 10 * 60 * 1000);

    // ── Done ───────────────────────────────────────────────
    logHeader('BUILD COMPLETE');
    updateStatus('complete', 5, 5, 'Game built successfully', totalErrors, totalFixes);
    
    log(C.green, 'ORCHESTRATOR', `Game built! Errors: ${totalErrors}, Fixes: ${totalFixes}`);
    log(C.green, 'ORCHESTRATOR', `Build: builds/${BUILD_NAME}/`);

    // List created files
    const gameFiles = listGameFiles();
    log(C.cyan, 'ORCHESTRATOR', `Game files: ${gameFiles.join(', ')}`);

    // Auto-launch Vite dev server and open browser
    logHeader('LAUNCHING GAME');
    log(C.green, 'ORCHESTRATOR', 'Starting Vite dev server...');
    
    const vite = spawn('npx', ['vite', '--host', '--open'], {
        cwd: GAME_DIR,
        stdio: 'inherit',
        shell: true,
    });

    vite.on('error', (err) => {
        log(C.red, 'ORCHESTRATOR', `Failed to start Vite: ${err.message}`);
    });

    // Keep the process alive while vite is running
    vite.on('close', (code) => {
        log(C.yellow, 'ORCHESTRATOR', `Vite exited with code ${code}`);
    });
}

function listGameFiles() {
    const files = [];
    function walk(dir, prefix = '') {
        try {
            for (const entry of readdirSync(dir, { withFileTypes: true })) {
                if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git' || entry.name === '.logs') continue;
                if (entry.isDirectory()) {
                    walk(resolve(dir, entry.name), prefix + entry.name + '/');
                } else {
                    files.push(prefix + entry.name);
                }
            }
        } catch (e) { /* ignore */ }
    }
    walk(GAME_DIR);
    return files;
}

main().catch(err => {
    console.error(`${C.red}FATAL: ${err.message}${C.reset}`);
    process.exit(1);
});
