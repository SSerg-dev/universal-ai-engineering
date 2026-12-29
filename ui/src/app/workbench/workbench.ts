import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from "@angular/core";
import { RunAgentResultSchema, type RunAgentResult } from "../../../../server/src/domain/agent-contracts.js";
import { TaskDescriptionSchema, type TaskBlueprint } from "../../../../server/src/domain/task-blueprint-contracts.js";
import {
  activeDomainTag,
  ActiveDomainResponseSchema,
  TaskBlueprintResponseSchema,
  type ActiveDomainResponse,
} from "../../../../server/src/domain/workbench-contracts.js";

@Component({
  selector: "uaos-workbench",
  templateUrl: "./workbench.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkbenchComponent {
  protected readonly task = signal("");
  protected readonly draft = signal<TaskBlueprint | null>(null);
  protected readonly analyzing = signal(false);
  protected readonly analysisError = signal("");
  protected readonly active = signal<ActiveDomainResponse | null>(null);
  protected readonly loadingDomain = signal(true);
  protected readonly domainError = signal("");
  protected readonly question = signal("");
  protected readonly running = signal(false);
  protected readonly execution = signal<RunAgentResult | null>(null);
  protected readonly executionError = signal("");
  readonly #lifetime = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.#lifetime.abort());
    void this.loadActiveDomain();
  }

  protected async loadActiveDomain(): Promise<void> {
    this.loadingDomain.set(true);
    this.domainError.set("");
    this.active.set(null);
    try {
      const response = await fetch("/api/v1/active-domain", { cache: "no-store", signal: this.#lifetime.signal });
      if (response.status === 404) return;
      if (!response.ok) throw new Error("Active domain unavailable");
      this.active.set(ActiveDomainResponseSchema.parse(await response.json()));
    } catch {
      if (!this.#lifetime.signal.aborted) this.domainError.set("Не удалось проверить активный домен. Обновите страницу.");
    } finally {
      this.loadingDomain.set(false);
    }
  }

  protected async analyze(event: Event): Promise<void> {
    event.preventDefault();
    if (this.analyzing()) return;
    this.draft.set(null);
    this.analysisError.set("");
    const task = TaskDescriptionSchema.safeParse(this.task());
    if (!task.success) {
      this.analysisError.set("Опишите задачу (до 2048 символов).");
      return;
    }
    this.analyzing.set(true);
    try {
      const response = await fetch("/api/v1/task-blueprints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: task.data }),
        signal: this.#lifetime.signal,
      });
      if (!response.ok) throw new Error("Task analysis unavailable");
      this.draft.set(TaskBlueprintResponseSchema.parse(await response.json()).blueprint);
    } catch {
      if (!this.#lifetime.signal.aborted) this.analysisError.set("Не удалось получить черновик. Проверьте API и повторите попытку.");
    } finally {
      this.analyzing.set(false);
    }
  }

  protected async run(event: Event, domain: ActiveDomainResponse): Promise<void> {
    event.preventDefault();
    const question = this.question().trim();
    if (this.running() || !question) return;
    this.running.set(true);
    this.execution.set(null);
    this.executionError.set("");
    try {
      const response = await fetch("/api/v1/agent-runs", {
        method: "POST",
        headers: { "Content-Type": "application/json", "If-Match": activeDomainTag(domain) },
        body: JSON.stringify({ question }),
        signal: this.#lifetime.signal,
      });
      if (response.status === 412) {
        this.executionError.set("Активный домен изменился. Проверьте его перед повторным запуском.");
        this.question.set("");
        await this.loadActiveDomain();
        return;
      }
      this.execution.set(RunAgentResultSchema.parse(await response.json()));
    } catch {
      if (!this.#lifetime.signal.aborted) this.executionError.set("Не удалось получить результат выполнения.");
    } finally {
      this.running.set(false);
    }
  }
}
