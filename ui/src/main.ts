import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { InspectorComponent } from "./app/inspector";
import { WorkbenchComponent } from "./app/workbench/workbench";

@Component({
  selector: "uaos-app",
  imports: [InspectorComponent, WorkbenchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (workbench) { <uaos-workbench /> } @else { <uaos-inspector /> }`,
})
class AppComponent {
  protected readonly workbench = /^\/workbench\/?$/u.test(window.location.pathname);
}

bootstrapApplication(AppComponent, { providers: [provideZonelessChangeDetection()] }).catch(() => {
  document.body.textContent = "Не удалось открыть интерфейс. Обновите страницу.";
});
