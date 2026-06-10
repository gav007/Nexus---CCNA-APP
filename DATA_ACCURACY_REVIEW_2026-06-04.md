# CCNA Quiz Data Accuracy Review - 2026-06-04

Reviewed file:

`public/data/cleaned_all_questions.json`

## Removal Update

After this review, the 8 high-risk rows listed below were removed from the active dataset.

- Backup kept at `public/data/cleaned_all_questions.backup_before_high_risk_removal_2026-06-04.json`
- Active dataset count after removal: 1,894 questions
- The valid duplicate command question, `netacad-e76b6c7d6d`, remains in the dataset.
- Post-removal checks found no answer-key mismatches and no remaining high-risk "Refer to the exhibit" questions without image/context.

## Scope

This is a first-pass data QA review focused on study safety:

- JSON/schema validity
- answer-key alignment
- duplicate IDs and duplicate question text
- "Choose two/three" answer count alignment
- image/exhibit availability
- obvious question/answer mismatches

This does not certify every answer as Cisco-authoritative. Full certification still needs a Cisco/NetAcad source-key review for any source material not present in this repository.

## Summary

- Total questions before removal: 1,902
- Total questions after removal: 1,894
- Unique IDs after removal: 1,894
- Unique sources/modules/checkpoints: 55
- Question types:
  - single_choice: 1,624
  - multiple_choice: 258
  - matching: 20
- Image-backed questions: 116
- Image references marked locally found by the cleaner: 116
- Missing images recorded by the dataset: 0

## Mechanical Checks Passed

No issues found for:

- duplicate question IDs
- missing question IDs
- empty question text
- missing metadata fields
- missing correct answers
- single-choice questions with multiple correct answers
- correct_answers mismatching choices marked `is_correct`
- correct answers not present in choices
- duplicate choice IDs/text
- "Choose two/three" wording with the wrong number of correct answers

## High-Risk Findings

### 1. Definite Bad Question/Answer Pairing

Row 879, `netacad-eed4a39420`

- Source: `checkpoint_ccna2_m1_m4_switching_vlans_intervlan`
- Source question ID: `211552`
- Question: "Which command displays the encapsulation type, the voice VLAN ID, and the access mode VLAN for the Fa0/1 interface?"
- Current correct answer: "Port Fa0/11 will be returned to VLAN 1."
- Current choices are about `no switchport access vlan`, not about a show command.
- Feedback also explains `no switchport access vlan`, confirming the question text is paired with the wrong answer set/feedback.

Recommendation:

- Do not use this row for study until corrected or removed.
- The duplicate row 880, `netacad-e76b6c7d6d`, has the same question with the coherent answer `show interfaces Fa0/1 switchport`.
- Best safe action: quarantine row 879 unless the original raw question text can be recovered.

### 2. Exhibit-Dependent Rows With No Exhibit

These questions say "Refer to the exhibit" but have no image and no enough embedded topology/context in the visible question text. They are unsafe for study unless the missing topology/exhibit is restored or the required context is added to the question.

Rows:

- 547, `netacad-fb6ba2740d` - CCNA2 M3 VLANs
- 548, `netacad-bfb6a3c228` - CCNA2 M3 VLANs
- 549, `netacad-2cb4009112` - CCNA2 M3 VLANs
- 859, `netacad-8d0da8cb4c` - CCNA2 M15 Troubleshoot Static and Default Routes
- 860, `netacad-ed33a3fb17` - CCNA2 M15 Troubleshoot Static and Default Routes
- 861, `netacad-a0dfb55920` - CCNA2 M15 Troubleshoot Static and Default Routes
- 1750, `netacad-659a2d3f84` - CCNA3 M6-8 WAN Concepts checkpoint

Notes:

- Rows 547-549 have feedback that explains the missing VLAN topology, but the learner cannot see that before answering.
- Rows 859-861 depend on a topology involving PC1, R1, R2, and R3.
- Row 1750 depends on a NAT overload exhibit to identify inside/outside local/global addresses.

Recommendation:

- Restore the original exhibit image where possible.
- If no image is available, rewrite the question text to include the required topology and IP/address context.
- Until then, exclude these from study sessions.

## Duplicate Question Text Review

Duplicate question text groups: 49

Contradictory duplicate groups by exact answer-string comparison: 7

Most are not true contradictions:

- punctuation/capitalization differences
- equivalent wording
- same concept asked in module and checkpoint with different but valid correct phrasing

Needs action:

- Row 879 vs row 880 is a real contradiction and should be fixed/quarantined.

Worth human review:

- XML vs HTML duplicate:
  - Row 1184, `netacad-54a975d9a7`
  - Row 1886, `netacad-6796c3374a`
  - Both answers are conceptually defensible, but row 1886 has a typo in one distractor: "quotation makes" should be "quotation marks".
- Voice traffic duplicate:
  - Row 1454, `netacad-27e705bbd5`
  - Row 1830, `netacad-fb467fdf7d`
  - Both answer sets appear to be different valid characteristics, but this should be confirmed against the Cisco source key.

## Lower-Risk Clean-Up Items

- Row 1886 has "quotation makes" in a choice; likely typo for "quotation marks".
- Several source/exhibit strings include preserved typos from source text such as "ouput" or unusual unit casing like "Kbs". These are probably source-derived, but they should be reviewed if the aim is polished study material.

## Recommended Turlis Review Order

1. Fix or quarantine row 879 immediately.
2. Restore/rewrite exhibit-dependent rows 547, 548, 549, 859, 860, 861, and 1750.
3. Review duplicate question groups with different answer strings.
4. Run a Cisco/NetAcad source-key check module by module, starting with checkpoint sources because they contain the highest-risk mixed/exhibit questions.
5. Only after that, mark the dataset as study-safe.

## Current Verdict

The active dataset is safer after removing the known high-risk rows, and the mechanical checks pass.

It still should not be called 100% Cisco-certified until Turlis or another reviewer checks the remaining answers against Cisco/NetAcad source material module by module.
