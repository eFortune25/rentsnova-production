import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage, type Language } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

interface LanguageSwitchProps {
  variant?: "icon" | "full" | "minimal";
  className?: string;
}

const languages: { code: Language; name: string; flag: string }[] = [
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
];

export function LanguageSwitch({ variant = "icon", className }: LanguageSwitchProps) {
  const { language, setLanguage } = useLanguage();

  const currentLang = languages.find((l) => l.code === language) || languages[0];

  if (variant === "minimal") {
    return (
      <button
        onClick={() => setLanguage(language === "en" ? "fr" : "en")}
        className={cn(
          "flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors",
          className
        )}
      >
        <Globe className="h-4 w-4" />
        <span className="uppercase">{language}</span>
      </button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={variant === "icon" ? "icon" : "sm"}
          className={cn(
            variant === "full" && "gap-2",
            className
          )}
        >
          <Globe className="h-4 w-4" />
          {variant === "full" && (
            <span className="uppercase">{language}</span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {languages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => setLanguage(lang.code)}
            className={cn(
              "flex items-center gap-2 cursor-pointer",
              language === lang.code && "bg-accent"
            )}
          >
            <span className="text-lg">{lang.flag}</span>
            <span>{lang.name}</span>
            {language === lang.code && (
              <span className="ml-auto text-primary">✓</span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default LanguageSwitch;
