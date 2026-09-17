import { Component, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../services/auth';
import { Group } from '../../services/group';

@Component({
  selector: 'app-group-create',
  imports: [FormsModule, RouterLink],
  templateUrl: './group-create.html',
  styleUrl: './group-create.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class GroupCreate {
  private authService = inject(Auth);
  private groupService = inject(Group);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  
  name = '';
  description = '';
  ageLimit = 0;
  colourTheme = '#3366cc';
  errorMessage = '';

  onSubmit() {
    this.errorMessage = '';
    
    const currentUser = this.authService.getCurrentUser();

    if(!currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    if(!this.name.trim()) {
      this.errorMessage = 'Group name is required';
      return;
    }

    this.groupService.createGroup(this.name, this.description, this.ageLimit, this.colourTheme, currentUser.id).subscribe({
      next: () => {
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.errorMessage = err.error?.error || "Failed to create group, please try again";
        this.cdr.markForCheck();
      }
    });
  }
}
