import { Component, EventEmitter, inject, Output, signal } from '@angular/core';
import { navigeteTo } from '../../shared/common-functions';
import { Common } from '../../shared/common';
import { AuthService } from '../../account/auth.service';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';
import { I18nService } from '../../shared/i18n/i18n.service';
import { BrandMark } from '../brand-mark';

@Component({
  selector: 'app-login',
  imports: [CommonModule, ReactiveFormsModule, TranslatePipe, BrandMark],
  templateUrl: './login.html',
  styleUrl: '../auth-card.scss',
})
export class Login {
  @Output() changeAuth = new EventEmitter<string>();
  showPassword: boolean = false;
  busy = signal(false);

  public common = inject(Common);
  private authService = inject(AuthService);
  private fb = inject(FormBuilder);
  private toastr = inject(ToastrService);
  private i18n = inject(I18nService);

  loginForm: FormGroup = this.buildLoginForm();

  login() {
    if (this.busy()) return;
    this.busy.set(true);
    this.authService
      .authenticate(this.loginForm.value.username, this.loginForm.value.password)
      .subscribe({
        next: (response) => {
          this.authService.storeToken(response.token, response.refreshToken);
          this.authService.setUsername(response.username);
          this.authService.setUserData(response);
          this.common.navigateTo('/dashboard');
        },
        error: (error) => {
          this.busy.set(false);
          this.toastr.error(
            this.i18n.t('auth.invalidCredentials'),
            this.i18n.t('auth.loginFailed'),
          );
        },
      });
  }
  swithToRegister() {
    this.changeAuth.emit('register');
  }
  buildLoginForm() {
    return this.fb.group({
      username: [''],
      password: [''],
    });
  }
}
