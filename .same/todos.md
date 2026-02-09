# RentsNova Global Expansion - Implementation Todos

## Phase 1: Database & Types
- [x] Create migration SQL for global expansion (currency, phone, language)
- [x] Update database.types.ts with new fields
- [x] Update Profile interface (phone E.164, country_code, preferred_language)
- [x] Update Property interface (currency, country_code)

## Phase 2: Currency System
- [x] Extend currency.ts with global currencies (USD, EUR, GBP, etc.)
- [x] Add ISO-2 country codes mapping
- [x] Create formatCurrencyFromMinor() using Intl.NumberFormat
- [ ] Update all price displays to use property currency

## Phase 3: Phone Input
- [x] Install react-phone-number-input library
- [x] Create PhoneInput component with country picker
- [x] Auto-detect country from browser
- [x] Update CompleteProfilePage with new phone input
- [x] Update AccountPage with phone management

## Phase 4: Language System (i18n)
- [x] Update LanguageContext to sync with user profile
- [x] Add browser language detection (fr-* → FR, else EN)
- [x] Create LanguageSwitch component
- [x] Add language switch to footer and account settings
- [ ] Add missing translations

## Phase 5: Property Creation Updates
- [x] Add country selector to property form
- [x] Auto-set currency based on country
- [x] Make currency editable only before first unit
- [x] Lock currency indicator in UI

## Phase 6: Testing & Cleanup
- [ ] Test all flows with different currencies
- [ ] Test phone input validation
- [ ] Test language switching
- [ ] Create version and verify
- [ ] Run database migration in Supabase

## Notes
- Database migration file: `.same/migrations/global-expansion.sql`
- Run the migration in Supabase SQL Editor before deploying
