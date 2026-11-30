#!/usr/bin/env bash

set -e

echo "=========================================="
echo "🔍 Running Pre-Commit Verification Checks"
echo "=========================================="
echo ""

echo "1/4 🎨 Checking code formatting (Prettier)..."
npm run format:check

echo ""
echo "2/4 🧹 Checking linting rules (ESLint)..."
npm run lint

echo ""
echo "3/4 🧪 Running unit test suite with coverage thresholds (Vitest)..."
npm run test:coverage

echo ""
echo "4/4 🏗️ Validating TypeScript build (tsc & Vite)..."
npm run build

echo ""
echo "=========================================="
echo "✅ All pre-commit verification checks passed!"
echo "=========================================="
