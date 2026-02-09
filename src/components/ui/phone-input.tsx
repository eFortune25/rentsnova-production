import { forwardRef, useEffect, useState } from "react";
import PhoneInputBase, { type Country, type Value } from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import "react-phone-number-input/style.css";
import { cn } from "@/lib/utils";
import { detectBrowserCountry } from "@/lib/currency";

export interface PhoneInputProps {
  value?: string;
  onChange: (value: string | undefined) => void;
  defaultCountry?: Country;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  error?: boolean;
}

/**
 * PhoneInput component with country picker
 * Stores value in E.164 format (e.g., +237612345678, +14155551234)
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ value, onChange, defaultCountry, placeholder, disabled, className, error }, ref) => {
    const [detectedCountry, setDetectedCountry] = useState<Country | undefined>(defaultCountry);

    // Auto-detect country from browser if not provided
    useEffect(() => {
      if (!defaultCountry) {
        const browserCountry = detectBrowserCountry();
        if (browserCountry) {
          setDetectedCountry(browserCountry as Country);
        } else {
          // Default to Cameroon if detection fails
          setDetectedCountry("CM");
        }
      }
    }, [defaultCountry]);

    const handleChange = (value?: Value) => {
      onChange(value as string | undefined);
    };

    return (
      <div className={cn("relative", className)}>
        <PhoneInputBase
          ref={ref as any}
          international
          countryCallingCodeEditable={false}
          defaultCountry={detectedCountry}
          value={value as Value}
          onChange={handleChange}
          placeholder={placeholder || "Enter phone number"}
          disabled={disabled}
          flags={flags}
          className={cn(
            "flex h-10 w-full rounded-lg border bg-background text-sm ring-offset-background",
            "focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
            error ? "border-destructive" : "border-input",
            disabled && "cursor-not-allowed opacity-50",
            "[&_.PhoneInputInput]:flex-1 [&_.PhoneInputInput]:bg-transparent",
            "[&_.PhoneInputInput]:px-3 [&_.PhoneInputInput]:py-2",
            "[&_.PhoneInputInput]:outline-none [&_.PhoneInputInput]:border-0",
            "[&_.PhoneInputInput]:placeholder:text-muted-foreground",
            "[&_.PhoneInputCountry]:flex [&_.PhoneInputCountry]:items-center",
            "[&_.PhoneInputCountry]:pl-3 [&_.PhoneInputCountry]:pr-1",
            "[&_.PhoneInputCountry]:border-r [&_.PhoneInputCountry]:border-input",
            "[&_.PhoneInputCountryIcon]:w-5 [&_.PhoneInputCountryIcon]:h-4",
            "[&_.PhoneInputCountryIcon]:rounded-sm [&_.PhoneInputCountryIcon]:overflow-hidden",
            "[&_.PhoneInputCountrySelectArrow]:ml-1 [&_.PhoneInputCountrySelectArrow]:opacity-60",
            "[&_.PhoneInputCountrySelect]:absolute [&_.PhoneInputCountrySelect]:inset-0",
            "[&_.PhoneInputCountrySelect]:opacity-0 [&_.PhoneInputCountrySelect]:cursor-pointer"
          )}
        />
      </div>
    );
  }
);

PhoneInput.displayName = "PhoneInput";

/**
 * Format phone number for display
 * E.164 format: +237612345678 → +237 612 345 678
 */
export function formatPhoneDisplay(phone: string | undefined): string {
  if (!phone) return "";

  // Simple formatting - add spaces every 3 digits after country code
  const match = phone.match(/^\+(\d{1,3})(\d+)$/);
  if (match) {
    const [, countryCode, number] = match;
    const formatted = number.replace(/(\d{3})(?=\d)/g, "$1 ");
    return `+${countryCode} ${formatted}`;
  }

  return phone;
}

/**
 * Validate phone number (basic validation)
 * Returns true if the phone number appears valid
 */
export function isValidPhoneNumber(phone: string | undefined): boolean {
  if (!phone) return false;
  // E.164 format: + followed by 7-15 digits
  return /^\+[1-9]\d{6,14}$/.test(phone);
}

export default PhoneInput;
