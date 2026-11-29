---
name: ui-fixed-windows
description: FRONTLINE UI rule — windows/panels must keep a fixed size; content scrolls inside instead of the box resizing
metadata:
  type: feedback
---

UI container windows (nation window, panels, popups) must not change size when their content changes (expanding sections, longer text). Give the box a fixed size and scroll or clip inside it.

**Why:** the user said a box that resizes as sections expand looks bad (2026-11-28, about the nation window).
**How to apply:** for any new or reworked window, set a fixed width and height (clamped to the screen) and put a ScrollContainer inside. Never call ResetSize on toggle. Related: [[frontline-status]], [[korean-replies]].
