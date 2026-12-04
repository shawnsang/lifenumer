# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Type

WeChat Mini Program (微信小程序) for calculating "Life Numbers" (生命数字) - a numerology system based on the I Ching bagua.

## Development Commands

```bash
# WeChat DevTools - use the GUI application to preview and test
# No npm build commands for the mini program itself

# Install dependencies (for any future tooling)
npm install

# Lint (if ESLint is configured)
npm run lint
```

## Architecture

### Life Number Calculation (Core Logic)
Located in `utils/life-number.js`:
1. Concatenate year + month + day into a date string
2. Sum all digits
3. **Innate number** (先天数字): `sum % 8`, treating 0 as 8
4. **Acquired number** (后天数字): reduce sum to single digit, then `% 8`, treating 0 as 8
5. **Combined number**: `${innate}${acquired}` (e.g., "54")

### Page Flow
- **`pages/index/index`** - Date input page. User selects birthdate, clicks calculate, navigates to result page with query parameters
- **`pages/result/result`** - Results page. Reads `innate`, `acquired`, `combined` from URL options, fetches bagua info and interpretation data, displays with sharing capability

### Data Utilities
- **`utils/bagua.js`** - Maps numbers 1-8 to I Ching trigrams (乾兑離震巽坎艮坤) with element, nature, direction, color
- **`utils/interpretations.js`** - Maps 64 combined numbers to interpretation content (core personality, traits, advice)
- **`utils/life-number.js`** - Pure calculation function, no dependencies

### Configuration
- **`app.json`** - Mini program page registry and navigation bar styling
- **`project.config.json`** - WeChat DevTools project configuration (appid, compileType, libVersion)
- **`package.json`** - Contains Next.js dependencies but these are not used by the mini program itself

## Key Implementation Details

- Pages use `wx.navigateTo` with URL query parameters to pass calculation results
- Both pages implement `onShareAppMessage` for WeChat sharing
- `setTimeout` in index page simulates a 1-second calculation loading state
- Bagua colors are stored as 8-character hex (RGBA format, e.g., `#eef0f4ff`)