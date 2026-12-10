import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { Field } from "@/components/Field";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

const Settings = () => {
  const { toast } = useToast();
  const [name, setName] = useState("Acme workspace");
  const [email, setEmail] = useState("team@example.com");
  const [landing, setLanding] = useState("overview");
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [compact, setCompact] = useState(false);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({ title: "Settings saved", description: "Your changes have been applied." });
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Workspace preferences for this prototype." />

      <form onSubmit={onSubmit} className="max-w-3xl space-y-8">
        <section>
          <SectionHeader>Workspace</SectionHeader>
          <Card className="mt-3 p-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Workspace name" htmlFor="ws-name">
                <Input id="ws-name" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Contact email" htmlFor="ws-email" help="Where account notifications are sent.">
                <Input id="ws-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Default landing page" htmlFor="ws-landing" wide>
                <Select value={landing} onValueChange={setLanding}>
                  <SelectTrigger id="ws-landing">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="overview">Overview</SelectItem>
                    <SelectItem value="items">Items</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </Card>
        </section>

        <section>
          <SectionHeader>Preferences</SectionHeader>
          <Card className="mt-3 divide-y divide-border p-0">
            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <Label htmlFor="pref-email" className="font-medium">Email notifications</Label>
                <p className="text-sm text-muted-foreground">Get an email when an item changes status.</p>
              </div>
              <Switch id="pref-email" checked={emailNotifs} onCheckedChange={setEmailNotifs} />
            </div>
            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <Label htmlFor="pref-compact" className="font-medium">Compact tables</Label>
                <p className="text-sm text-muted-foreground">Show more rows per screen with tighter spacing.</p>
              </div>
              <Switch id="pref-compact" checked={compact} onCheckedChange={setCompact} />
            </div>
          </Card>
        </section>

        <div className="flex justify-end">
          <Button type="submit">Save changes</Button>
        </div>
      </form>
    </>
  );
};

export default Settings;
