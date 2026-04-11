#!/usr/bin/env node

/**
 * Stream Parser - Parses Claude Code's stream-json output
 * and updates the explainer log with human-readable narration.
 * 
 * Usage: node stream-parser.js <explainer_log> <status_file>
 */

import { createInterface } from 'readline';
import { appendFileSync, writeFileSync, readFileSync } from 'fs';

const explainerLog = process.argv[2];
const statusFile = process.argv[3];

if (!explainerLog || !statusFile) {
    console.error('Usage: node stream-parser.js <explainer_log> <status_file>');
    process.exit(1);
}

// Initialize explainer log
writeFileSync(explainerLog, `=== CLAUDKIE AUTONOMOUS AGENT ===\nStarted: ${new Date().toISOString()}\n\n`);

const rl = createInterface({
    input: process.stdin,
    terminal: false
});

let lastToolUse = '';
let lastAssistantText = '';
let messageBuffer = '';

function timestamp() {
    return new Date().toLocaleTimeString('en-US', { hour12: false });
}

function logExplainer(phase, message) {
    const entry = `[${timestamp()}] ${phase}: ${message}\n`;
    try {
        appendFileSync(explainerLog, entry);
    } catch (e) {
        // ignore write errors
    }
    // Also print to stdout for the terminal view
    const colors = {
        'THINKING': '\x1b[36m',    // cyan
        'CODING': '\x1b[33m',      // yellow
        'RUNNING': '\x1b[32m',     // green
        'ERROR': '\x1b[31m',       // red
        'TOOL': '\x1b[35m',        // magenta
        'RESULT': '\x1b[34m',      // blue
    };
    const color = colors[phase] || '\x1b[0m';
    process.stderr.write(`${color}[${timestamp()}] ${phase}\x1b[0m: ${message}\n`);
}

rl.on('line', (line) => {
    let data;
    try {
        data = JSON.parse(line);
    } catch {
        // Not JSON, just print raw
        process.stdout.write(line + '\n');
        return;
    }

    // Print raw JSON to stdout (for the terminal)
    process.stdout.write(line + '\n');

    // Parse different message types from Claude Code stream
    const type = data.type;

    if (type === 'assistant' && data.message) {
        // Assistant text message
        const content = data.message.content;
        if (Array.isArray(content)) {
            for (const block of content) {
                if (block.type === 'text') {
                    lastAssistantText = block.text;
                    // Extract first meaningful line as explanation
                    const firstLine = block.text.split('\n').find(l => l.trim().length > 10) || block.text.substring(0, 100);
                    logExplainer('THINKING', firstLine.trim());
                }
                if (block.type === 'tool_use') {
                    lastToolUse = block.name;
                    const toolDescriptions = {
                        'write_file': `Writing file: ${block.input?.file_path || block.input?.path || 'unknown'}`,
                        'edit_file': `Editing file: ${block.input?.file_path || block.input?.path || 'unknown'}`,
                        'read_file': `Reading: ${block.input?.file_path || block.input?.path || 'unknown'}`,
                        'execute_command': `Running: ${(block.input?.command || '').substring(0, 80)}`,
                        'bash': `Running: ${(block.input?.command || '').substring(0, 80)}`,
                        'list_directory': `Listing: ${block.input?.path || 'current directory'}`,
                    };
                    const desc = toolDescriptions[block.name] || `Using tool: ${block.name}`;
                    logExplainer('TOOL', desc);
                }
            }
        }
    }

    if (type === 'tool_result' || type === 'result') {
        if (data.error) {
            logExplainer('ERROR', `Tool error: ${String(data.error).substring(0, 100)}`);
        } else {
            logExplainer('RESULT', `Tool completed: ${lastToolUse}`);
        }
    }

    // Handle content_block_delta for streaming
    if (type === 'content_block_delta') {
        const delta = data.delta;
        if (delta?.type === 'text_delta') {
            messageBuffer += delta.text;
            // Flush buffer on newlines
            if (messageBuffer.includes('\n')) {
                const lines = messageBuffer.split('\n');
                messageBuffer = lines.pop() || '';
                for (const l of lines) {
                    if (l.trim().length > 5) {
                        logExplainer('CODING', l.trim().substring(0, 120));
                    }
                }
            }
        }
    }
});

rl.on('close', () => {
    logExplainer('RESULT', '=== Agent finished ===');
    process.exit(0);
});
