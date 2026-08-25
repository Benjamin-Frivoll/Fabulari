import { Component, inject, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Auth, User } from '../../services/auth';

@Component({
  selector: 'app-super-admin',
  imports: [FormsModule, RouterLink],
  templateUrl: './super-admin.html',
  styleUrl: './super-admin.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class SuperAdmin implements OnInit {
  private authService = inject(Auth);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  currentUser: User | null = null;
  filterType = 'all';

  //mock data
  mockGroupRequests = [
    { id: '1', name: 'group9', requestedBy: 'user3@test.com', description: 'Sports fans', ageLimit: 13, colourTheme: '#33cc33' },
    { id: '2', name: 'group11', requestedBy: 'user5@test.com', description: 'Book club', ageLimit: 0, colourTheme: '#cccc33' },
    { id: '3', name: 'group18', requestedBy: 'user6@test.com', description: 'Music club', ageLimit: 16, colourTheme: '#3333cc' },
  ];

  mockAuditLog = [
    { id: '1', type: 'group_created', actor: 'user1 (SuperAdmin)', target: 'group4', details: 'Approved', timestamp: '20/08/2026 10:30' },
    { id: '2', type: 'user_banned', actor: 'user12', target: 'user45', details: 'Ban user5, I don\'t like him', timestamp: '19/08/2026 12:43' },
    { id: '3', type: 'user_registered', actor: 'system', target: 'user31', details: 'Account created', timestamp: '18/08/2026 10:45' },
  ];

  mockBannedUsers = [
    { id: '67', email: 'user67@test.com' },
    { id: '69', email: 'user69@test.com' },
  ];

  ngOnInit() {
    this.currentUser = this.authService.getCurrentUser();

    if(!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }
  }

  get filteredAuditLog() {
    if(this.filterType === 'all') {
      return this.mockAuditLog;
    }

    return this.mockAuditLog.filter(entry => entry.type === this.filterType);
  }

  get auditTypes(): string[] {
    const types = this.mockAuditLog.map(e => e.type);
    return ['all', ...new Set(types)];
  }

  approveGroup(request: { id: string, name: string }) {
    this.mockGroupRequests = this.mockGroupRequests.filter(r => r.id !== request.id);
    this.mockAuditLog.unshift({
        id: crypto.randomUUID(),
        type: 'group_created',
        actor: this.currentUser?.email || 'SuperAdmin',
        target: request.name,
        details: 'Approved',
        timestamp: new Date().toLocaleDateString('en-GB'),
    });
  }

  rejectGroup(request: { id: string; name: string }) {
    const reason = prompt('Enter a reasjon for rejection');

    if(reason) {
      this.mockGroupRequests = this.mockGroupRequests.filter(r => r.id !== request.id);
    }
  }
}
