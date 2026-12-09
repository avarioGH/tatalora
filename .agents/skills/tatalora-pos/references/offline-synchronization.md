# Offline Operation & Synchronization

- **Offline-Capable**: Local product/price cache, local cart persistence, offline cash/manual-EDC transaction queue with client-generated UUID `idempotency_key`.
- **Online-Only**: Real-time QRIS/e-wallet verification, gift card/store credit balance checks, cross-outlet stock transfers. Never mark a provider payment as verified while offline.
- **Sync**: Idempotent batch upload on reconnect, stale inventory conflict detection (never silently overwrite), and manual recovery queue for failed syncs.
