import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { mensajeDeError } from '../../datos/api.service';
import { AuthService } from '../../services/auth.service';
import { UsuariosService } from '../../../modules/usuarios/usuarios.service';
import { linkWhatsApp, TELEFONO_SOPORTE_DESARROLLADOR } from '../../utils/whatsapp.utils';

@Component({
  standalone: false,
  selector: 'app-login',
  templateUrl: 'login.component.html',
  styleUrls: ['login.component.css']
})
export class LoginComponent implements OnInit {
  form!: FormGroup;
  showPassword = false;
  loading = false;
  loginError = '';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private authService: AuthService,
    private usuariosService: UsuariosService
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      usuario:  ['', Validators.required],
      password: ['', Validators.required],
      recordar: [false],
    });
  }

  get f() { return this.form.controls; }

  /** Abre WhatsApp para recuperar la contraseña. */
  get recuperarPasswordUrl(): string {
    return linkWhatsApp(
      TELEFONO_SOPORTE_DESARROLLADOR,
      'Hola, necesito recuperar la contraseña de mi usuario en el sistema.'
    );
  }

  async onSubmit(): Promise<void> {
    if (this.loading) return;
    this.loginError = '';
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading = true;
    try {
      await this.usuariosService.iniciarSesion(this.f['usuario'].value, this.f['password'].value);
      await this.router.navigate([this.authService.moduloInicialUrl()]);
    } catch (error) {
      this.loginError = mensajeDeError(error, 'No se pudo iniciar sesión.');
    } finally {
      this.loading = false;
    }
  }
}
