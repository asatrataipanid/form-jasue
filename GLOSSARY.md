# Glossary

Project vocabulary for the JASEU campaign form. Use these terms consistently in code, APIs, database names, tests, and UI copy.

| Term | Meaning |
|---|---|
| **Campaign** | The JASEU registration experience, including its form, public-page content, availability, versions, and submissions. Version 1 supports one active campaign. |
| **Form Schema** | The ordered definition of fields, validation, summary columns, identity field, and cross-field rules. |
| **Draft** | The editable campaign configuration that is not visible to applicants until published. |
| **Form Version** | An immutable snapshot of the form schema and public-page content created by publishing a draft. |
| **Published Version** | The form version currently served to new applicants. |
| **Field** | One admin-configurable form element with a stable ID, type, label, settings, and validation. |
| **Archived Field** | A field removed from future versions but retained so historical submissions remain understandable. |
| **Identity Field** | The required text field whose answer identifies an applicant in admin lists and search. |
| **Summary Field** | One of at most five fields selected for display in the main submissions table. |
| **System Field** | Application-owned metadata that cannot be removed in the builder: registration code, submission time, form version, and curation status. |
| **Cross-field Rule** | Validation derived from multiple fields, initially the minimum sum rule used for combined follower counts. |
| **Submission** | One applicant response tied permanently to the exact form version used for validation. |
| **Submission Answer** | A value keyed by stable field ID inside a submission. |
| **Submission File** | A protected uploaded image or PDF associated with one submission and field. |
| **Public Page Configuration** | Editable banner, focal point, campaign copy, Instagram link, submit copy, consent copy, success copy, and closed-form copy. |
| **Availability** | Whether the campaign accepts submissions, based on manual state and optional opening/closing times. |
| **Publish** | Validate the draft, create an immutable version, and make it active for newly opened forms. |
| **Restore** | Copy an old version into the draft; publishing it creates a new version rather than mutating history. |
| **Legacy Registration** | A row created by the current hard-coded form before the dynamic form migration. |
