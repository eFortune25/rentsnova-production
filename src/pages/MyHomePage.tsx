import { Home } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function MyHomePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">My Home</h1>
        <p className="text-muted-foreground">
          View your current rental details
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Home className="h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium mb-2">No Active Rental</h3>
          <p className="text-muted-foreground text-center mb-4 max-w-sm">
            You don't have an active rental yet. Browse available listings to find your next home.
          </p>
          <Button asChild>
            <Link to="/listings">Browse Listings</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
