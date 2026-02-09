import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Phone, ArrowRight, CheckCircle2, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PhoneInput, isValidPhoneNumber } from "@/components/ui/phone-input";
import { useAuth } from "@/context/AuthContext";
import { useLanguage, type Language } from "@/context/LanguageContext";
import { detectBrowserLanguage, detectBrowserCountry } from "@/lib/currency";
import type { Country } from "react-phone-number-input";

export function CompleteProfilePage() {
  const { user, completeProfile, isLoading } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [phone, setPhone] = useState<string | undefined>("");
  const [selectedLanguage, setSelectedLanguage] = useState<Language>(language);
  const [detectedCountry, setDetectedCountry] = useState<Country>("CM");
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  // Detect browser country and language on mount
  useEffect(() => {
    const browserCountry = detectBrowserCountry();
    if (browserCountry) {
      setDetectedCountry(browserCountry as Country);
    }

    const browserLang = detectBrowserLanguage();
    setSelectedLanguage(browserLang);
    setLanguage(browserLang);
  }, [setLanguage]);

  const handlePhoneChange = (value: string | undefined) => {
    setPhone(value);
    setPhoneError("");
  };

  const handleLanguageChange = (lang: Language) => {
    setSelectedLanguage(lang);
    setLanguage(lang);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setPhoneError("");

    // Validate phone if provided
    if (phone && !isValidPhoneNumber(phone)) {
      setPhoneError("Please enter a valid phone number");
      return;
    }

    setIsSubmitting(true);

    try {
      const { error: profileError } = await completeProfile({
        phone: phone || undefined,
      });

      if (profileError) {
        setError(profileError);
        setIsSubmitting(false);
        return;
      }

      // Navigate to appropriate dashboard based on role
      navigate("/dashboard");
    } catch (err) {
      setError("Failed to complete profile. Please try again.");
      setIsSubmitting(false);
    }
  };

  const getRoleDescription = () => {
    switch (user?.role) {
      case "landlord":
        return language === "fr"
          ? "Vous vous inscrivez en tant que Propriétaire. Vous pourrez gérer vos propriétés, unités et locataires."
          : "You're signing up as a Landlord. You'll be able to manage properties, units, and tenants.";
      case "agent":
        return language === "fr"
          ? "Vous vous inscrivez en tant qu'Agent. Vous pourrez aider les propriétaires à gérer leurs biens."
          : "You're signing up as an Agent. You'll be able to help landlords manage their properties.";
      default:
        return language === "fr"
          ? "Vous vous inscrivez en tant que Locataire. Vous pourrez parcourir les annonces et gérer votre location."
          : "You're signing up as a Tenant. You'll be able to browse listings and manage your rental.";
    }
  };

  const getRoleIcon = () => {
    switch (user?.role) {
      case "landlord":
        return "🏢";
      case "agent":
        return "💼";
      default:
        return "🏠";
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 to-white p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary">
            <span className="text-primary-foreground font-bold text-lg">R</span>
          </div>
          <span className="font-bold text-2xl">
            Rents<span className="text-primary">Nova</span>
          </span>
        </Link>

        <Card className="border-0 shadow-xl">
          <CardHeader className="space-y-1 text-center">
            <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="h-8 w-8 text-green-600" />
            </div>
            <CardTitle className="text-2xl font-bold">
              {language === "fr" ? "Complétez votre profil" : "Complete Your Profile"}
            </CardTitle>
            <CardDescription>
              {language === "fr" ? "Une dernière étape pour commencer" : "Just one more step to get started"}
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-6">
              {error && (
                <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
                  {error}
                </div>
              )}

              {/* User Info Display */}
              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-2xl">
                    {getRoleIcon()}
                  </div>
                  <div>
                    <p className="font-semibold">{user?.fullName || "User"}</p>
                    <p className="text-sm text-muted-foreground">{user?.email}</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  {getRoleDescription()}
                </p>
              </div>

              {/* Language Selection */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  {language === "fr" ? "Langue préférée" : "Preferred Language"}
                </Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={selectedLanguage === "en" ? "default" : "outline"}
                    className="flex-1"
                    onClick={() => handleLanguageChange("en")}
                  >
                    <span className="mr-2">🇺🇸</span>
                    English
                  </Button>
                  <Button
                    type="button"
                    variant={selectedLanguage === "fr" ? "default" : "outline"}
                    className="flex-1"
                    onClick={() => handleLanguageChange("fr")}
                  >
                    <span className="mr-2">🇫🇷</span>
                    Français
                  </Button>
                </div>
              </div>

              {/* Phone Number (Optional) */}
              <div className="space-y-2">
                <Label htmlFor="phone" className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  {language === "fr" ? "Numéro de téléphone" : "Phone Number"}
                  <span className="text-xs text-muted-foreground">
                    ({language === "fr" ? "Optionnel" : "Optional"})
                  </span>
                </Label>
                <PhoneInput
                  value={phone}
                  onChange={handlePhoneChange}
                  defaultCountry={detectedCountry}
                  placeholder={language === "fr" ? "Entrez votre numéro" : "Enter phone number"}
                  error={!!phoneError}
                />
                {phoneError && (
                  <p className="text-xs text-destructive">{phoneError}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {language === "fr"
                    ? "Ajouter votre numéro aide les propriétaires et agents à vous contacter plus rapidement."
                    : "Adding your phone number helps landlords and agents contact you faster."}
                </p>
              </div>
            </CardContent>
            <CardFooter>
              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || isLoading}
              >
                {isSubmitting
                  ? (language === "fr" ? "Configuration..." : "Setting up...")
                  : (language === "fr" ? "Terminer la configuration" : "Complete Setup")}
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </CardFooter>
          </form>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-4">
          {language === "fr" ? (
            <>
              En complétant votre profil, vous acceptez nos{" "}
              <a href="#" className="text-primary hover:underline">Conditions d'utilisation</a>
              {" "}et{" "}
              <a href="#" className="text-primary hover:underline">Politique de confidentialité</a>.
            </>
          ) : (
            <>
              By completing your profile, you agree to our{" "}
              <a href="#" className="text-primary hover:underline">Terms of Service</a>
              {" "}and{" "}
              <a href="#" className="text-primary hover:underline">Privacy Policy</a>.
            </>
          )}
        </p>
      </div>
    </div>
  );
}
