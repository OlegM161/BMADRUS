---
stepsCompleted: []
inputDocuments: []
---

# {{project_name}} — разложение по эпикам

## Overview

Этот документ содержит полное разложение на эпики и истории для {{project_name}}: декомпозицию требований из PRD, UX Design (если есть) и архитектуры до выполнимых историй.

## Requirements Inventory

### Functional Requirements

{{fr_list}}

### NonFunctional Requirements

{{nfr_list}}

### Additional Requirements

{{additional_requirements}}

### UX Design Requirements

{{ux_design_requirements}}

### FR Coverage Map

{{requirements_coverage_map}}

## Epic List

{{epics_list}}

<!-- Повтор для каждого эпика из epics_list (N = 1, 2, 3…) -->

## Epic {{N}}: {{epic_title_N}}

{{epic_goal_N}}

<!-- Повтор для каждой истории (M = 1, 2, 3…) в эпике N -->

### Story {{N}}.{{M}}: {{story_title_N_M}}

As a {{user_type}},
I want {{capability}},
So that {{value_benefit}}.

**Acceptance Criteria:**

<!-- для каждого AC этой истории -->

**Given** {{precondition}}
**When** {{action}}
**Then** {{expected_outcome}}
**And** {{additional_criteria}}

<!-- конец повтора истории -->
