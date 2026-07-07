#!/usr/bin/env node
import { execSync } from 'node:child_process';

execSync('npm run check', { stdio: 'inherit' });
console.log('\n✅ ship-it: all checks passed — ready to push.\n');
