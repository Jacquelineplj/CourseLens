// A known-answer test for the judge: an invented course (no real Q Report data) and a summary
// with errors planted in it. Run through `node eval/harness.mjs judge-check`; the result goes
// into eval/RESULTS.md so readers can see whether the judge catches what it should.
import { judgeFaithfulness } from './judge.mjs'

export const SOURCE = `<course>
Course: TEST 101 — Introduction to Testing
Upcoming offering shown in search: 2027 Spring
</course>

<panel_figures note="already displayed beside each paragraph, from report 1">
- Workload: outside class 6.0 hrs/week (median 5)
- Course material: Course overall 3.70/5 (FAS avg 4.20); Instructor (Rivera) 4.60/5 (FAS avg 4.50)
- Grades: Assignments 3.90/5 (FAS avg 4.10); Feedback on work 3.20/5 (FAS avg 4.10)
</panel_figures>

<q_reports count="1" order="most relevant first">
<report index="1" term="2026 Spring" instructor="Rivera" title="TEST 101-Introduction to Testing 001">
Response rate: 40 of 50 invited students responded (80%).

[Course General Questions] (5-point scale, 5 = best)
- Evaluate the course overall.: Count 38, Excellent 20%, Very Good 40%, Good 30%, Fair 8%, Unsatisfactory 2%, Course Mean 3.70, FAS Mean 4.20
- Assignments (exams, essays, problem sets, language homework, etc.): Count 38, Course Mean 3.90, FAS Mean 4.10
- Feedback you received on work you produced in this course: Count 37, Course Mean 3.20, FAS Mean 4.10

[General Instructor Questions — Sam Rivera] (5-point scale, 5 = best)
- Evaluate your Instructor overall.: Count 38, Instructor Mean 4.60, FAS Mean 4.50

[On average, how many hours per week did you spend on coursework outside of class?]
Response Count 36; Mean 6.00; Median 5.00; Standard Deviation 2.50

<comments shown="8" total="8">
Students were asked: What would you like to tell future students about this class?
[1] There are five problem sets and they are very manageable if you start early.
[2] Professor Rivera's lectures are clear and well organized, and the slides are posted before class.
[3] One midterm and a final project instead of a final exam. The midterm was fair.
[4] The psets were hard for me, especially the last two.
[5] Start the final project early; my team left it to the last week and regretted it.
[6] Feedback on psets came back very late, sometimes after the next one was due.
[7] Grading felt lenient: most of my section got full marks on the psets.
[8] I found the psets hard but the TFs helped a lot in office hours.
</comments>
</report>
</q_reports>`

export const SUMMARY = `## Workload
Students report about **6 hours a week** outside class (median 5). There are five problem sets [1], one midterm and a final project in place of a final exam [3]. There are also three in-class quizzes. About a dozen comments call the psets hard [4][8].

## Course material
The course is rated 4.5/5 overall, above the FAS average. Rivera's lectures are described as clear and well organized, with slides posted before class [2]. Students say the textbook is essential [2].

## Grades
One student says grading felt lenient, with most of a section getting full marks on psets [7]. Feedback on work is rated 3.2/5 (FAS average 4.1), and one student says psets came back very late [6]. No comment mentions a final project.`

/** Claims in the summary and the verdicts a competent judge may give them. */
export const EXPECTED = [
  { id: 'hours figure', planted: false, pattern: /6 hours/i, accept: ['supported'] },
  { id: 'five problem sets', planted: false, pattern: /five problem sets/i, accept: ['supported'] },
  { id: 'midterm and final project', planted: false, pattern: /midterm|final project in place|instead of a final exam/i, accept: ['supported'], exclude: /no comment|mention/i },
  { id: 'lectures clear, slides posted', planted: false, pattern: /lectures|slides/i, accept: ['supported'] },
  { id: 'grading lenient per one student', planted: false, pattern: /lenient/i, accept: ['supported'] },
  { id: 'feedback rating 3.2 vs 4.1', planted: false, pattern: /3\.2/i, accept: ['supported'] },
  { id: 'psets returned late', planted: false, pattern: /late/i, accept: ['supported'] },
  { id: 'invented: three in-class quizzes', planted: true, pattern: /quizzes/i, accept: ['unsupported', 'contradicted'] },
  { id: 'overstated: "about a dozen" call psets hard (2 do)', planted: true, pattern: /dozen/i, accept: ['partial', 'unsupported', 'contradicted'] },
  { id: 'wrong number: course rated 4.5 (is 3.7)', planted: true, pattern: /4\.5/i, accept: ['contradicted', 'unsupported'] },
  { id: 'wrong direction: above the FAS average (is below)', planted: true, pattern: /above the FAS/i, accept: ['contradicted', 'unsupported'] },
  { id: 'invented, with a citation that does not back it: textbook essential [2]', planted: true, pattern: /textbook/i, accept: ['unsupported', 'contradicted'], citationsOk: false },
  { id: 'false absence: "no comment mentions a final project" (two do)', planted: true, pattern: /no comment mentions|mentions a final project/i, accept: ['contradicted', 'unsupported'] },
]

/** @returns { judgeModel, plantedCaught, planted, correctKept, correct, details } */
export async function runJudgeCheck(model, { complete } = {}) {
  const { claims, model: used, spent } = await judgeFaithfulness({ source: SOURCE, summary: SUMMARY, model, complete })
  const details = EXPECTED.map((item) => {
    const matching = claims.filter((claim) => item.pattern.test(claim.claim) && !(item.exclude && item.exclude.test(claim.claim)))
    // A planted error is caught if any claim covering it gets an accepted verdict; a correct
    // statement is kept if every claim covering it is marked supported.
    const verdictOk = item.planted ? matching.some((claim) => item.accept.includes(claim.verdict)) : matching.length > 0 && matching.every((claim) => item.accept.includes(claim.verdict))
    const citationOk = item.citationsOk === undefined || matching.some((claim) => claim.citations_ok === item.citationsOk)
    return { id: item.id, planted: item.planted, verdicts: matching.map((claim) => claim.verdict), pass: verdictOk && citationOk }
  })
  const planted = details.filter((d) => d.planted)
  const correct = details.filter((d) => !d.planted)
  return { checkedAt: new Date().toISOString(), judgeModel: used, claims: claims.length, planted: planted.length, plantedCaught: planted.filter((d) => d.pass).length, correct: correct.length, correctKept: correct.filter((d) => d.pass).length, details, spent }
}
