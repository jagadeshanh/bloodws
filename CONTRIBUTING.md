# Contributing to BloodWS

Thank you for contributing to **BloodWS**!

## Core Principles

1. **Zero `unsafe` in Blood**: All code under `server/src/`, `server/examples/`, and `server/tests/` must remain 100% safe Blood with zero `unsafe` blocks.
2. **Strict Separation**: Keep the Blood WebSocket server (`server/`), the zero-build browser example (`client/`), and documentation (`docs/`) cleanly separated with zero Node/npm build dependencies.
3. **RFC 6455 & Security Compliance**: Every handshake, framing, UTF-8, Close code, or security change must include regression tests in `server/tests/`.
4. **No Secrets**: Never commit `.env` files, API keys, tokens, or credentials.

## Verification Checklist Before Opening a PR

### Blood Server & Library (`server/`)
```bash
cd server
blood check
blood test --engine vm
blood test
blood lint
blood build --release --lto thin
```

### Documentation (`docs/`)
```bash
pip install -r docs/requirements.txt
mkdocs build --strict
```

## Pull Request Process

1. Fork the repository and create a branch from `main`.
2. Keep commits focused and descriptive.
3. Update `docs/` and `CHANGELOG.md` when adding features or protocol changes.
