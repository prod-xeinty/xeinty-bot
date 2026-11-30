---
name: XEINTY
description: A monochrome music workspace for beatmakers
colors:
  canvas: "#050506"
  panel: "#0c0c0f"
  raised: "#303032"
  field: "#111112"
  light-panel: "#eeeeec"
  text: "#f4f4f2"
  secondary-text: "#a2a2a3"
  ink: "#141414"
typography:
  display:
    fontFamily: "Oswald Variable, sans-serif"
    fontSize: "clamp(32px, 4vw, 48px)"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.045em"
  body:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "12px"
    fontWeight: 500
rounded:
  control: "10px"
  card: "18px"
  feature: "24px"
spacing:
  tight: "8px"
  regular: "16px"
  section: "24px"
components:
  button-primary:
    backgroundColor: "{colors.light-panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
    padding: "0 16px"
---

## Overview

The Mini App uses the XEINTY marketplace visual language across its workspace and public profiles. Near-black glass panels frame monochrome cover art and compact player controls.

## Colors

Near-black and graphite surfaces use directional highlights and fine neutral borders. White playback buttons provide a consistent interaction across the library and player.

### Light theme

The optional light theme uses a soft neutral canvas, white work surfaces and graphite text. Silver feature cards and the original cover art carry across both themes. Dark controls anchor the light theme in the navigation, player and primary actions. Portaled menus and the launch screen follow the saved theme.

## Typography

Oswald sets primary headings, Manrope carries the interface, and JetBrains Mono distinguishes BPM, musical key, and playback time. Mobile text inputs use 16px type.

## Layout

Desktop uses a 216px rail and a content column capped at 870px. Below 840px the rail disappears. Mobile uses a single column with 16px side padding, two functional header controls and a floating four-item dock above Telegram safe-area insets. The dock opens Bиты, Создать, Публикация and Обзор.

## Elevation & Depth

Thin borders and muted highlights distinguish panels, controls, and the navigation dock. Focus indicators, short entrances, and existing pointer highlights support interaction. The library and loop catalog show a moving field of points inspired by the marketplace hero. The Canvas 2D effect pauses when the page is hidden and stays still when reduced motion is enabled.

## Shapes

The light player has 24px corners, work panels 18–22px, small controls 9–12px. The project artwork has its own smaller radius within the player. Rounded shapes form a hierarchy, not a blanket pill treatment.

## Components

The featured project shows its cover, an audio availability state and an action to open the beat. Demo projects offer a publication shortcut instead of a false play control; a real uploaded audio file enables playback. The publication workspace holds a single-beat selector with Telegram and YouTube editors and video export, plus a Telegram-only batch mode that selects saved beats first and accepts device files as an option. Beat detail holds data and an honest statistics state with publication links. The upload action opens the working new-bit form. Demo projects and uploaded recordings use their existing cover artwork.

## Do's and Don'ts

- Keep sample data and local-only state explicit.
- Use a bright surface only for the current project or the main new-bit action.
- Keep controls meaningful and keyboard focus visible.
- Do not show fake statistics, pretend to publish to external services or attach a playable control to a demo with no audio.
