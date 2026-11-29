---
name: no-midline-comments
description: When patching C# by text replace in FRONTLINE, never append // comments mid-line — they swallow the rest of the line
metadata:
  type: feedback
---

When a text replacement adds a comment in the middle of a line (more code follows on the same line), use `/* */`, never `//`. A `//` comments out everything after it on that line. This has silently removed fields and statements several times (Enemy declaration, RiotCd, the PP() helper); sometimes it still compiled.

**Why:** many FRONTLINE lines pack several statements; a replace that ends with `// note` swallows the rest of the line.
**How to apply:** before adding a `//` note, check whether the replaced text is followed by more code on that line; if unsure, use `/* */`. Related: [[frontline-status]].
