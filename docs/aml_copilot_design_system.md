---
name: "AML Copilot — Customer.io SaaS Light"
description: "Airy, light-first SaaS dashboard design system inspired by Customer.io for Anti-Money Laundering (AML) monitoring, batch EOD log ingestion, and AI Copilot investigation."
---

## Overview

AML Copilot is an enterprise compliance and anti-money laundering (AML) SaaS dashboard designed for financial risk analysts and compliance officers. The interface embodies **Minimalism** paired with **Corporate / Modern** clarity: generous whitespace, crisp pure-white analytical canvases framed by soft neutral-tinted navigation rails, minimal hairline borders, and calm teal-mint data accents. Every surface prioritizes scannability, low cognitive load, and instant legibility of Vietnamese compliance copy and tabular risk figures.

## Colors

The palette pairs a deep, authoritative teal primary (`#00685F`) with soft mint data tones (`#8DD3CB` for chart bars and subtle status highlights) over bright, airy neutral surfaces. Semantic warning and danger hues are reserved strictly for risk severity badges, anomaly alerts, and cluster flags.

- **Primary & Mint:** Deep teal anchors primary actions and active states; soft mint (`mint-80`, `mint-70`) drives bar charts and positive batch health indicators.
- **Surfaces:** Pure white (`surface-container-lowest`) forms the main analytical canvas, while `surface` and `surface-container-low` distinguish the persistent left sidebar and top utility bar without heavy dividers.
- **Borders & Outlines:** Minimalist 1px hairline borders use `neutral-90` (`#DFE3E1`) and `outline-variant` (`#BDC9C6`) at low visual weight.

```yaml
colors:
  mint-70: "#72B7B0"
  mint-80: "#8DD3CB"
  mint-90: "#A9F0E7"
  mint-95: "#B7FEF6"
  neutral-90: "#DFE3E1"
  neutral-95: "#EEF2F0"
  tertiary-95: "#FFEDE8"
  tertiary-80: "#FFB59D"
  light:
    primary: "#00685F"
    on-primary: "#FFFFFF"
    primary-container: "#198278"
    on-primary-container: "#F4FFFC"
    secondary: "#446460"
    on-secondary: "#FFFFFF"
    secondary-container: "#C6EAE3"
    on-secondary-container: "#4A6A66"
    tertiary: "#8E4831"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#AC6046"
    on-tertiary-container: "#FFFBFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    warning: "#904D00"
    on-warning: "#FFFFFF"
    warning-container: "#FFDCC3"
    on-warning-container: "#2F1500"
    danger: "#BF0715"
    on-danger: "#FFFFFF"
    danger-container: "#FFDAD6"
    on-danger-container: "#410002"
    background: "#F6FAF8"
    on-background: "#181C1C"
    surface: "#F6FAF8"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1F4F2"
    surface-container: "#EBEFED"
    surface-container-high: "#E5E9E7"
    surface-container-highest: "#DFE3E1"
    on-surface: "#181C1C"
    surface-variant: "#D9E5E2"
    on-surface-variant: "#3E4947"
    outline: "#6E7977"
    outline-variant: "#BDC9C6"
  dark:
    primary: "#7BD6CB"
    on-primary: "#003732"
    primary-container: "#419F95"
    on-primary-container: "#001412"
    secondary: "#ABCDC8"
    on-secondary: "#153632"
    secondary-container: "#2F4F4A"
    on-secondary-container: "#9DBFB9"
    tertiary: "#FFB59D"
    on-tertiary: "#571E0A"
    tertiary-container: "#CE7B60"
    on-tertiary-container: "#260500"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    warning: "#FFB77D"
    on-warning: "#4D2600"
    warning-container: "#6E3900"
    on-warning-container: "#FFDCC3"
    danger: "#FFB4AB"
    on-danger: "#690005"
    danger-container: "#93000B"
    on-danger-container: "#FFDAD6"
    background: "#101413"
    on-background: "#DFE3E1"
    surface: "#101413"
    surface-container-lowest: "#0A0F0E"
    surface-container-low: "#181C1C"
    surface-container: "#1C2120"
    surface-container-high: "#262B2A"
    surface-container-highest: "#313635"
    on-surface: "#DFE3E1"
    surface-variant: "#3E4947"
    on-surface-variant: "#BDC9C6"
    outline: "#879391"
    outline-variant: "#3E4947"
```

## Typography

**Mulish** provides crisp geometric clarity for headings and greeting titles, **Commissioner** delivers high-legibility humanist proportions for Vietnamese body text, navigation items, and activity logs, and **Spline Sans Mono** renders tabular metrics, batch IDs, timestamps, and keyboard shortcuts.

```yaml
typography:
  display-md:
    fontFamily: "Mulish"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Mulish"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Mulish"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Mulish"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The dashboard uses a **Fluid App-Shell Grid**: a fixed `232px` left navigation sidebar (`surface`), a slim `56px` top search and utility bar (`surface`), and an airy pure-white (`surface-container-lowest`) main workspace split into a primary analytical column (~70%) and a right-hand activity & batch status column (~30%). Generous `24px`–`32px` gutters separate blocks so cards breathe without heavy containers.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy relies on **Low-contrast outlines** and **Tonal layers** rather than drop shadows. The sidebar and top bar sit on `surface` (`#F6FAF8`), while the main workspace elevates onto pure white `surface-container-lowest` (`#FFFFFF`) bounded by a crisp `1px` `neutral-90` hairline. Cards use subtle `1px` `neutral-90` borders with zero box-shadow in resting state, shifting to `outline-variant` on hover.

## Shapes

Clean, approachable SaaS geometry with `8px` default corners on cards and inputs, `6px` on sidebar nav pills and buttons, and `9999px` pills for status badges and avatars.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp, immediate, and understated. Hovering chart bars, suggestion cards, or sidebar items transitions background and border colors within `120ms`. Nothing bounces or loops for decoration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Copy is written in clear, professional Vietnamese tailored for banking compliance and AML investigation teams.

- **Tone of voice:** Calm, analytical, and direct. Avoid marketing hype or alarmist phrasing.
- **Capitalisation:** Sentence case for headings, card titles, and action buttons; concise labels for sidebar groups (`Giám sát`, `Điều tra`, `Dữ liệu`).
- **Numbers & timestamps:** Always use `tabular-nums` for transaction counts, VND/USD volumes, risk scores, and relative timestamps (`4 phút trước`, `14:30:05`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
