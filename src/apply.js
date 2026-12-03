import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { read, safePath } from './files.js';

export function atomicWrite(destination, data, mode) {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const temp = path.join(path.dirname(destination), '.atb-' + randomUUID() + '.tmp');
  try {
    fs.writeFileSync(temp, data, { flag: 'wx', mode });
    if (mode !== undefined) fs.chmodSync(temp, mode);
    fs.renameSync(temp, destination);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

export function backupFolder() {
  return '.ai/.backup/' + new Date().toISOString().replace(/[:.-]/g, '') + '-' + randomUUID().slice(0, 8);
}

export function acquireLock(root) {
  const lock = safePath(root, '.ai/.atb-lock');
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  let lockHandle;
  try {
    lockHandle = fs.openSync(lock, 'wx');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error('Another atb run may be in progress. If no atb process is running, delete .ai/.atb-lock and retry.');
  }
  try {
    fs.writeFileSync(lockHandle, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }) + '\n');
  } catch (error) {
    fs.closeSync(lockHandle);
    fs.unlinkSync(lock);
    throw error;
  }
  const identity = fs.fstatSync(lockHandle);
  return {
    root,
    release({ preserve = false } = {}) {
      fs.closeSync(lockHandle);
      if (preserve) return;
      const current = fs.lstatSync(lock, { throwIfNoEntry: false });
      if (current?.ino === identity.ino && current.dev === identity.dev) fs.unlinkSync(lock);
    },
  };
}

export function apply(root, actions, backup, heldLock) {
  const changes = actions.filter(action => action.after !== undefined);
  if (!changes.length) return;
  if (heldLock && heldLock.root !== root) throw new Error('Lock belongs to another project');
  const lock = heldLock ?? acquireLock(root);
  const written = [];
  try {
    for (const action of changes) {
      const current = read(root, action.file);
      if (current === undefined ? action.before !== undefined : !action.before?.equals(current)) {
        throw new Error('File changed since planning: ' + action.file);
      }
      if (current) {
        const mode = fs.statSync(safePath(root, action.file)).mode & 0o777;
        action.mode = mode;
        const original = safePath(root, backup + '/' + action.file);
        fs.mkdirSync(path.dirname(original), { recursive: true });
        fs.writeFileSync(original, current, { flag: 'wx' });
      }
    }
    for (const action of changes) {
      atomicWrite(safePath(root, action.file), action.after, action.mode);
      written.push(action);
    }
  } catch (error) {
    const failures = [];
    for (const action of written.reverse()) {
      try {
        const destination = safePath(root, action.file);
        if (action.before) atomicWrite(destination, action.before, action.mode);
        else fs.unlinkSync(destination);
      } catch {
        failures.push(action.file);
      }
    }
    if (failures.length) throw new Error(error.message + '; rollback failed for ' + failures.join(', ') + '; see ' + backup);
    throw error;
  } finally {
    if (!heldLock) lock.release();
  }
}
