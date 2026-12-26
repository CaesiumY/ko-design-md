// A usage terms record for the tests of the scripts that read one: every place
// looked in and nothing found, plus the rows a test adds.

import { TERMS_PLACES, TERMS_SUBJECTS, termsWithAnswer } from "./usage-terms"

const READ_ON = "2026-12-26"

/** A row whose terms forbid or condition a use, in the brand's words. */
export const termsRow = (about: Array<string>, verdict = "금지") => ({
  place: "브랜드 사이트",
  about,
  url: "https://brand.example/ci",
  read_on: READ_ON,
  verdict,
  quote: "승인 없는\n복제와 배포를 금합니다.",
})

export const termsRecord = (...more: Array<object>) => {
  const rows = TERMS_PLACES.map((place): object => ({
    place,
    about: TERMS_SUBJECTS,
    read_on: READ_ON,
    verdict: "찾지 못함",
    note: "바닥글을 봤으나 없음",
  }))
  return JSON.stringify({ public_institution: false, rows: [...rows, ...more] })
}

/** A record whose picture terms the user answered, leaving `without` out. */
export const answeredPictures = (without: Array<string>) =>
  termsWithAnswer(
    termsRecord(termsRow(["그림"])),
    "네",
    without,
    `${READ_ON}T02:00:00Z`
  )
