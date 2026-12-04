"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";

import { DEFAULT_ACCENT, type AccentColor } from "@/accent/accent";
import { AccentPicker } from "@/components/accent/accent-picker";
import { CreateHomeForm } from "@/components/homes/create-home-form";
import { OraCharacter } from "@/components/ora/ora-character";
import { SaveFailureAlert } from "@/components/settings/save-failure";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { useHydrated } from "@/components/ui/use-hydrated";
import {
  DISPLAY_NAME_MAX_LENGTH,
  displayNameSchema,
  type PreferencesPatchInput,
  type StoredPreferences,
} from "@/preferences/schema";
import { savePreferences, type PreferencesSaveError } from "@/preferences/api";

const STEPS = ["name", "accent", "home"] as const;
type Step = (typeof STEPS)[number];

export interface WelcomeWizardProps {
  readonly initialAccent: AccentColor | null;
  readonly defaultTimeZone: string;
  readonly timeZoneChoices: readonly string[];
}

/**
 * Three optional steps (name, accent, Home). Name and accent are saved through the preferences
 * API one step at a time, without refreshing the page, so the server-side "already set up" check
 * does not move the person away mid-way. Skipping saves nothing. Colours come from tokens and the
 * person's own choice only.
 */
export function WelcomeWizard({
  initialAccent,
  defaultTimeZone,
  timeZoneChoices,
}: WelcomeWizardProps) {
  const t = useTranslations("Welcome");
  const tSettings = useTranslations("Settings");
  const hydrated = useHydrated();
  const router = useRouter();
  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [nameInvalid, setNameInvalid] = useState(false);
  const [accent, setAccent] = useState<AccentColor | null>(initialAccent);

  const save = useMutation<StoredPreferences, PreferencesSaveError, PreferencesPatchInput>({
    mutationFn: savePreferences,
    scope: { id: "preferences" },
    onError: (error) => {
      if (error.failure === "signedOut") router.refresh();
    },
  });
  const next = () => {
    save.reset();
    setStep((current) => STEPS[Math.min(STEPS.indexOf(current) + 1, STEPS.length - 1)] ?? current);
  };

  const submitName = (event: SyntheticEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === "") {
      next();
      return;
    }
    const parsed = displayNameSchema.safeParse(trimmed);
    if (!parsed.success) {
      setNameInvalid(true);
      return;
    }
    setNameInvalid(false);
    save.mutate({ displayName: parsed.data }, { onSuccess: next });
  };

  const submitAccent = (event: SyntheticEvent) => {
    event.preventDefault();
    if (accent === initialAccent) {
      next();
      return;
    }
    save.mutate({ accentColor: accent }, { onSuccess: next });
  };

  const index = STEPS.indexOf(step);
  // The clicked button leaves the page with its step: focus moves to the new step's card instead.
  const stepRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const heading = stepRef.current?.querySelector<HTMLElement>("h2");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }, [step]);
  // The account layout (accent, name) is rendered once per visit, so leaving takes a full page load.
  const leave = (path: string) => (event: SyntheticEvent) => {
    event.preventDefault();
    window.location.assign(new URL(path, window.location.origin));
  };
  const skip = (
    <Button variant="ghost" disabled={!hydrated || save.isPending} onClick={next}>
      {t("skip")}
    </Button>
  );

  return (
    <div ref={stepRef} className="mx-auto flex max-w-xl flex-col gap-6">
      <div className="flex items-center gap-4">
        <div className="w-20 shrink-0">
          <OraCharacter motion="none" />
        </div>
        <div>
          <h1 className="text-page-title font-bold text-fg">{t("title")}</h1>
          <p className="text-body text-fg-muted" data-testid="welcome-step">
            {t("stepOf", { current: index + 1, total: STEPS.length })}
          </p>
        </div>
      </div>
      {step === "name" ? (
        <Card title={t("nameTitle")} description={t("nameDescription")}>
          <form noValidate onSubmit={submitName} className="flex flex-col gap-4">
            <TextField
              label={tSettings("displayName")}
              description={tSettings("displayNameHint", { max: DISPLAY_NAME_MAX_LENGTH })}
              autoComplete="nickname"
              dir="auto"
              maxLength={DISPLAY_NAME_MAX_LENGTH * 2}
              value={name}
              error={nameInvalid ? tSettings("displayNameInvalid") : undefined}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
            <SaveFailureAlert failure={save.error?.failure ?? null} />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={!hydrated} loading={save.isPending}>
                {t("continue")}
              </Button>
              {skip}
            </div>
          </form>
        </Card>
      ) : null}
      {step === "accent" ? (
        <Card title={t("accentTitle")} description={t("accentDescription")}>
          <form noValidate onSubmit={submitAccent} className="flex flex-col gap-4">
            <AccentPicker
              legend={tSettings("accentChoice")}
              value={accent ?? DEFAULT_ACCENT}
              previewColor={accent}
              onChange={(color) => {
                setAccent(color === DEFAULT_ACCENT ? null : color);
              }}
            />
            <SaveFailureAlert failure={save.error?.failure ?? null} />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={!hydrated} loading={save.isPending}>
                {t("continue")}
              </Button>
              {skip}
            </div>
          </form>
        </Card>
      ) : null}
      {step === "home" ? (
        <Card title={t("homeTitle")} description={t("homeDescription")}>
          <div className="flex flex-col gap-5">
            <CreateHomeForm
              defaultTimeZone={defaultTimeZone}
              timeZoneChoices={timeZoneChoices}
              onCreated={(id) => {
                // Soft navigation keeps the creation moment; the refresh re-renders the account
                // layout, so the name and accent saved above apply at once.
                router.push(`/homes/${id}`);
                router.refresh();
              }}
            />
            <div className="flex flex-wrap gap-3">
              <Link
                href="/homes/join"
                onClick={leave("/homes/join")}
                className="text-body link-action"
              >
                {t("joinHome")}
              </Link>
              <Link href="/" onClick={leave("/")} className="text-body link-action">
                {t("later")}
              </Link>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
