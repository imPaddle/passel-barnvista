import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-8 pt-16">
      <div className="text-center max-w-md">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          404
        </p>
        <h1 className="text-2xl font-medium tracking-tight text-foreground mb-3">
          Page not found
        </h1>
        <p className="text-sm text-muted-foreground mb-6">
          We couldn't find what you were looking for at{" "}
          <code className="font-mono text-xs">{location.pathname}</code>.
        </p>
        <Link to="/">
          <Button>Return home</Button>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
