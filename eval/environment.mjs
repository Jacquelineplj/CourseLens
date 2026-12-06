// The machine and software a run was made on, written into the run's run.json so that every
// reported number can be traced to its hardware and versions (see REPRODUCIBILITY.md).
import { cpus, release, totalmem } from 'node:os'

export function environment() {
  const processors = cpus()
  return {
    recordedAt: new Date().toISOString(),
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    osRelease: release(),
    cpu: processors[0]?.model || null,
    cores: processors.length,
    memoryGb: Math.round(totalmem() / 2 ** 30),
  }
}
