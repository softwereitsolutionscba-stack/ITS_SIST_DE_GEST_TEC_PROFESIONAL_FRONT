import { Component, OnInit } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';

import { APP_DESCRIPCION, APP_TITULO } from './core/version';

@Component({
  standalone: false,
  selector: 'body',
  template: '<router-outlet></router-outlet><app-ui-global></app-ui-global>',
})
export class AppComponent implements OnInit {
  constructor(private router: Router) {}

  ngOnInit() {
    document.title = APP_TITULO;
    const descripcion = document.querySelector('meta[name="description"]');
    if (descripcion) {
      descripcion.setAttribute('content', APP_DESCRIPCION);
    }

    this.router.events.subscribe((evt) => {
      if (!(evt instanceof NavigationEnd)) {
        return;
      }
      window.scrollTo(0, 0);
    });
  }
}
