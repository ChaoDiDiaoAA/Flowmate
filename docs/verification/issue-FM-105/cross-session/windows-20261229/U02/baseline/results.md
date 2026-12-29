# FM-105 · U02 · baseline

产品代码与 27e5682 一致。运行 bun --no-env-file run build:desktop、node --import tsx scripts/verification/doctor.ts desktop、bun --no-env-file run --cwd apps/web build。隔离检查 ready 后 clean。后续 Playwright 命令均指定独立输出目录。
