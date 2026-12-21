import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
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

  onSubmit(): void {
    this.loginError = '';
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading = true;
    setTimeout(() => {
      this.loading = false;
      const resultado = this.usuariosService.autenticarConBloqueo(
        this.f['usuario'].value,
        this.f['password'].value
      );
      if (resultado.bloqueado) {
        this.loginError = 'Usuario bloqueado temporalmente por intentos fallidos. Intente más tarde.';
        return;
      }
      const user = resultado.usuario;
      if (!user) {
        this.loginError = 'Usuario o contraseña incorrectos.';
        return;
      }
      this.authService.setSession(user.nombre, user.rol, user.id, user.tecnicoId, user.permisos);
      const destino = this.authService.moduloInicialUrl();
      this.router.navigate([destino]);
    }, 400);
  }
}
