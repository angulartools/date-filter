import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import moment from 'moment-timezone';
import { MatSelectionList, MatListOption } from '@angular/material/list';
import { TranslationPipe, TranslationService } from '@angulartoolsdr/translation';
import { ControlMaterialDateTimeComponent } from '@angulartoolsdr/control-material';
import { MatMenuTrigger, MatMenu } from '@angular/material/menu';
import { MatButton } from '@angular/material/button';
import { GlobalUtil } from './global-util';
import { SnackNotificationService } from '@angulartoolsdr/shared-utils';

@Component({
  selector: 'lib-date-filter',
  templateUrl: './date-filter.html',
  styleUrl: './date-filter.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, MatMenuTrigger, ControlMaterialDateTimeComponent, ReactiveFormsModule, MatMenu, MatSelectionList, MatListOption, TranslationPipe]
})
export class DateFilter {
  readonly filtroSelecionado = input<any>();
  readonly loading = input(false);
  readonly intervaloMaximo1Mes = input(false);
  readonly filtroPeriodos = input<any[]>(GlobalUtil.getPeriods(new Date()));
  readonly disabled = input(false);
  readonly minDateInicio = input<Date | null>();
  readonly minDateFim = input<Date | null>();
  readonly maxDateInicio = input<Date | null>();
  readonly maxDateFim = input<Date | null>();

  readonly filtrar = output<any>();
  readonly limpar = output<void>();
  readonly selectable = viewChild<MatSelectionList>('selectable');

  readonly formGroup = new FormGroup({
    periodo: new FormControl<any>(null, Validators.required),
    dataInicio: new FormControl<any>(null),
    dataFim: new FormControl<any>(null)
  });

  readonly labelDataMaximaPossivel = computed(() =>
    this.intervaloMaximo1Mes() ? 'PERIODO_MAXIMO_1_MES' : 'PERIODO_MAXIMO_1_ANO'
  );
  readonly PERIODO_INTERVALO = GlobalUtil.PERIODO_INTERVALO;
  readonly filtroPeriodo = signal<any>(null);

  private readonly toastrService = inject(SnackNotificationService);
  private readonly translate = inject(TranslationService);

  constructor() {
    effect(() => {
      this.filtroSelecionado();
      this.filtroPeriodos();
      this.intervaloMaximo1Mes();
      this.inicializarValores();
    });
  }

  inicializarValores() {
    const filtroSelecionado = this.filtroSelecionado();
    const periodos = this.filtroPeriodos() ?? [];

    for (const item of periodos) {
      item.selected = item.id === filtroSelecionado?.id;
    }

    if (filtroSelecionado?.id != null) {
      const periodo = periodos.find(item => item.id === filtroSelecionado.id);
      if (periodo != null) {
        this.filtroPeriodo.set(periodo);
        this.formGroup.controls.periodo.setValue(periodo, { emitEvent: false });
        if (periodo.id === this.PERIODO_INTERVALO) {
          this.formGroup.controls.dataInicio.setValidators([Validators.required]);
          this.formGroup.controls.dataFim.setValidators([Validators.required]);
          this.formGroup.controls.dataInicio.setValue(periodo.dataInicio ?? null, { emitEvent: false });
          this.formGroup.controls.dataFim.setValue(periodo.dataFim ?? GlobalUtil.getMaxNextDate(new Date()), { emitEvent: false });
        } else {
          this.formGroup.controls.dataInicio.clearValidators();
          this.formGroup.controls.dataFim.clearValidators();
          this.formGroup.controls.dataInicio.setValue(periodo.dataInicio, { emitEvent: false });
          this.formGroup.controls.dataFim.setValue(periodo.dataFim, { emitEvent: false });
        }
        this.formGroup.controls.dataInicio.updateValueAndValidity({ emitEvent: false });
        this.formGroup.controls.dataFim.updateValueAndValidity({ emitEvent: false });
        return;
      }
    }

    this.filtroPeriodo.set(null);
    this.formGroup.reset({ periodo: null, dataInicio: null, dataFim: null }, { emitEvent: false });
    this.formGroup.controls.dataInicio.clearValidators();
    this.formGroup.controls.dataFim.clearValidators();
    this.formGroup.controls.dataInicio.updateValueAndValidity({ emitEvent: false });
    this.formGroup.controls.dataFim.updateValueAndValidity({ emitEvent: false });
  }

  selectPeriodo(periodo: any, oldValue: boolean) {
    for (const item of this.filtroPeriodos()) {
      item.selected = false;
    }
    this.selectable()?.deselectAll();

    if (oldValue) {
      periodo.selected = false;
      this.filtroPeriodo.set(null);
      this.formGroup.controls.periodo.setValue(null);
      this.formGroup.controls.dataInicio.setValue(null);
      this.formGroup.controls.dataFim.setValue(null);
      this.limpar.emit();
      return;
    }

    periodo.selected = true;
    if (this.filtroPeriodo()?.id !== periodo.id) {
      this.formGroup.controls.periodo.setValue(periodo);
      this.filtroPeriodo.set(periodo);
      if (periodo.id === this.PERIODO_INTERVALO) {
        this.formGroup.controls.dataInicio.setValue(null);
        this.formGroup.controls.dataFim.setValue(GlobalUtil.getMaxNextDate(new Date()));
        periodo.dataInicio = this.formGroup.controls.dataInicio.value;
        periodo.dataFim = this.formGroup.controls.dataFim.value;
        this.formGroup.controls.dataInicio.setValidators([Validators.required]);
        this.formGroup.controls.dataFim.setValidators([Validators.required]);
      } else {
        this.formGroup.controls.dataInicio.clearValidators();
        this.formGroup.controls.dataFim.clearValidators();
        this.filtrar.emit(this.getDatasAtualizadas());
      }
      this.formGroup.controls.dataInicio.updateValueAndValidity();
      this.formGroup.controls.dataFim.updateValueAndValidity();
    }
  }

  isIntervaloDataValido(): boolean {
    if (!this.formGroup.valid) {
      if (this.formGroup.controls.periodo.invalid) {
        this.toastrService.warning(this.translate.instant('SELECIONE_PERIODO'));
        return false;
      } else if (this.formGroup.controls.dataInicio.invalid) {
        this.toastrService.warning(this.translate.instant('DATA_INICIO_INVALIDA'));
        return false;
      } else if (this.formGroup.controls.dataFim.invalid) {
        this.toastrService.warning(this.translate.instant('DATA_FIM_INVALIDA'));
        return false;
      }
      return false;
    }

    if (this.filtroPeriodo()?.id === GlobalUtil.PERIODO_INTERVALO) {
      const dataInicio = moment(this.formGroup.controls.dataInicio.value).toDate();
      const dataFim = moment(this.formGroup.controls.dataFim.value).toDate();
      const dataMaximaPossivel = this.intervaloMaximo1Mes()
        ? new Date(dataInicio.getFullYear(), dataInicio.getMonth() + 1, dataInicio.getDate() + 1)
        : new Date(dataInicio.getFullYear() + 1, dataInicio.getMonth(), dataInicio.getDate() + 1);

      if (dataMaximaPossivel < dataFim) {
        this.toastrService.warning(this.translate.instant(this.labelDataMaximaPossivel()));
        return false;
      }

      if (dataFim > GlobalUtil.getMaxNextDate(new Date())) {
        this.toastrService.warning(this.translate.instant('DATA_MAIOR_DIA_HOJE'));
        return false;
      }

      if (dataFim <= dataInicio) {
        this.toastrService.warning(this.translate.instant('DATA_FIM_MENOR_DATA_INICIO'));
        return false;
      }
    }

    return true;
  }

  getDatasAtualizadas() {
    const periodo = this.filtroPeriodo();
    if (periodo?.id !== GlobalUtil.PERIODO_INTERVALO) {
      const periodoAtualizado = GlobalUtil.getPeriods(new Date()).find(item => item.id === periodo.id);
      periodo.dataInicio = periodoAtualizado?.dataInicio;
      periodo.dataFim = periodoAtualizado?.dataFim;
    }
    return periodo;
  }

  limparSelecao() {
    this.formGroup.controls.periodo.setValue(null);
    this.formGroup.controls.dataInicio.setValue(null);
    this.formGroup.controls.dataFim.setValue(null);
    this.filtroPeriodo.set(null);

    for (const periodo of this.filtroPeriodos()) {
      periodo.selected = false;
    }
    this.selectable()?.deselectAll();
    this.inicializarValores();
  }

  selecionarDataInicio(event: Date | null) {
    this.formGroup.controls.dataInicio.setValue(event);
    const periodo = this.filtroPeriodo();
    if (periodo) {
      periodo.dataInicio = event;
      this.filtrar.emit(periodo);
    }
  }

  selecionarDataFim(event: Date | null) {
    this.formGroup.controls.dataFim.setValue(event);
    const periodo = this.filtroPeriodo();
    if (periodo) {
      periodo.dataFim = event;
      this.filtrar.emit(periodo);
    }
  }
}
