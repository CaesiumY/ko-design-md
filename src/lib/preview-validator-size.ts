import { brotliCompressSync, constants } from "node:zlib"
import { block, warn } from "./preview-validator-issue"
import type { ValidationIssue } from "./draft-validator"

// The size gate: what a browser downloads, weighed per download.

/**
 * One thing a browser downloads, named by a path its author can open.
 *
 * Defined here rather than beside its producer because the size gate is what
 * gives it meaning, and because this file imports nothing that pulls in a
 * devDependency (see the head of `preview-halves.ts`).
 *
 * `bytes` is passed rather than derived from `html`: the split layout takes it
 * from `fs.stat`, and the size tests set it independently of the markup so the
 * raw safety net can be reached without generating 256 KiB of fixture.
 */
export interface ServedDocument {
  name: string
  html: string
  bytes: number
}

// 크기 게이트는 실제로 배포되는 형태(brotli)를 잰다. Vercel 이 프리뷰 HTML 을
// `content-encoding: br` 로 서빙하므로 raw 바이트는 전송 비용이 아니다 —
// bezier 는 raw 155 KiB 인데 실제 다운로드는 19.5 KiB 다.
//
// **"배포되는 형태" 는 반쪽이 아니라 `preview.html` 한 파일이다.** 어느 테마를
// 보든 두 시트를 다 담은 그 문서를 받으므로, 재는 대상은 `PreviewHalves.served`
// 이고 재구성된 반쪽이 아니다. 임계값의 근거는 `checkServedSize` 주석에 있다.
//
// 이 단위가 게이트의 자체 문구("inline assets or duplicated markup have run
// away")와 실제로 일치한다: 반복 마크업은 압축돼 사라지고, base64 인라인
// 자산은 압축이 안 돼 그대로 남는다. 그리고 들여쓰기·가독성에 세금을 물리지
// 않는다 — 프리뷰는 사람이 읽고 고치는 산출물이고 prettier 대상이 아니다.
//
// q11 은 "호스트가 내보내는 정확한 바이트"의 약속이 아니라 결정론적 프록시다.
//
// ⚠️ 아래 두 임계값을 바꾸거나 **무엇을 재는지가 바뀌면** 문서의 **200 KiB
// 자가 점검선도 함께 다시 계산한다.** 프리뷰를 쓰는 에이전트는 brotli 를 계산할
// 수 없어서 rubric-preview.md · preview-html-author.md · preview-html-reviewer.md
// 가 raw 프록시를 준다. 그 수는 하드캡을 코퍼스의 최저 압축률로 나눠 역산한
// 값이라, 하드캡 안쪽이면서 실제 최대 파일보다 위에 있어야 한다. 재는 대상이 바뀌면 임계값을 건드리지 않아도 압축률과 최대 파일이
// 바뀌어 이 수가 거짓이 될 수 있다.
//
// 계약 테스트(design-md-skill-machine-gate.test.ts)는 이 역산을 다시 하지 않고,
// 세 문서가 같은 수를 적는지와 그 수가 raw 하드캡 아래인지만 본다. 셋이 함께
// 틀리는 경우는 이 주석만이 알려 준다.
const BROTLI_QUALITY = 11
const BLOCK_BROTLI_BYTES = 40 * 1024
const WARN_BROTLI_BYTES = 24 * 1024
// raw 안전망. 압축이 잘 되는 폭주(생성 루프가 같은 마크업을 무한 반복하는
// 종류)는 brotli 기준을 통과하므로 별도로 막는다.
const BLOCK_RAW_BYTES = 256 * 1024

function brotliBytes(html: string): number {
  return brotliCompressSync(Buffer.from(html, "utf8"), {
    params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY },
  }).length
}

/**
 * The size gate, weighed per download rather than per theme.
 *
 * It lives outside `checkFile` because its unit is a download, and under the
 * merged layout a download is not a half. Both themes fetch the same
 * `preview.html` carrying both stylesheets, so there is one thing to weigh and
 * one issue to report. Weighing each half would report one file twice, and
 * `brotliBytes` would weigh reconstructions nobody receives: each half holds
 * only part of the payload, so two halves under the cap can be one download
 * well over it.
 *
 * The thresholds are set for the served file and not for a half. Its brotli
 * size is what a viewer downloads, the catalogue's largest sits inside the
 * 24 KiB advisory budget, and the second sheet in every download is part of
 * the cost these numbers express, so there is no per-half headroom to give
 * back. The comment above the thresholds says what else to recompute when
 * they change.
 *
 * Rejected: dividing the caps by the number of halves. That is the same
 * reconstruction measured with a different ruler — it still cannot see a
 * payload that lands entirely in one sheet, and it invents a per-theme budget
 * that no HTTP response corresponds to.
 */
export function checkServedSize(
  { name, html, bytes }: ServedDocument,
  issues: Array<ValidationIssue>
): void {
  if (bytes > BLOCK_RAW_BYTES) {
    issues.push(
      block(
        "file-too-large-raw",
        name,
        `${name} is ${Math.round(bytes / 1024)}KB raw (> ${BLOCK_RAW_BYTES / 1024}KB) — generated markup has run away. Compressed size is not the issue here; the source itself is unreviewable.`
      )
    )
  }
  const wire = brotliBytes(html)
  if (wire > BLOCK_BROTLI_BYTES) {
    issues.push(
      block(
        "file-too-large",
        name,
        `${name} compresses to ${Math.round(wire / 1024)}KB brotli (> ${BLOCK_BROTLI_BYTES / 1024}KB hard cap) — inline assets have run away. Repetitive markup compresses away, so this size means real payload.`
      )
    )
  } else if (wire > WARN_BROTLI_BYTES) {
    issues.push(
      warn(
        "file-size-budget",
        name,
        `${name} compresses to ${Math.round(wire / 1024)}KB brotli (> ${WARN_BROTLI_BYTES / 1024}KB budget) — consider trimming showcase markup.`
      )
    )
  }
}
