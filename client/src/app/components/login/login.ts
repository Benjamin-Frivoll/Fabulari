import { Component, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router'
import { Auth } from '../../services/auth';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class Login {
  private authService = inject(Auth);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  email = '';
  password = '';
  errorMessage = '';

  onSubmit() {
    this.errorMessage = '';
    this.authService.login(this.email, this.password).subscribe({ //nothing happends to observable without subscribe, subscribe here will fire http request
      next: () => {   //success
        this.router.navigate(['/dashboard']);
      },
      error: (err) => { //error
        this.errorMessage = err.error?.error || 'Login failed, please try again';
        this.cdr.markForCheck();
      }
    });
  }
}