import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { NotificationsDropdown } from "./NotificationsDropdown";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Home } from "lucide-react";

interface GreetingHeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export function GreetingHeader({ searchQuery, onSearchChange }: GreetingHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">
          Cybersecurity Activity 2026
        </h1>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
        <div className="relative flex-1 sm:flex-none">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search for some activities"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full sm:w-64 pl-9 h-10 rounded-full bg-secondary/50 border-border/30 focus:bg-secondary focus:border-primary/50 transition-all"
          />
        </div>
        <NotificationsDropdown />
        <Link to="/" className="hidden sm:block">
          <Button variant="ghost" size="sm" className="text-muted-foreground gap-1">
            <Home className="h-4 w-4" /> Home
          </Button>
        </Link>
      </div>
    </div>
  );
}
