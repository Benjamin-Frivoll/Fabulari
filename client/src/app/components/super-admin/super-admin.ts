import { Component, inject, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Auth, User } from '../../services/auth';
import { GroupRequest, GroupRequestData } from '../../services/group-request';
import { GroupDeletionRequest, GroupDeletionRequestData } from '../../services/group-deletion-request';
import { AuditLog, AuditLogEntryData } from '../../services/audit.log';
import { Group, BannedSystemUser } from '../../services/group';

@Component({
  selector: 'app-super-admin',
  imports: [FormsModule, RouterLink, DatePipe],
  templateUrl: './super-admin.html',
  styleUrl: './super-admin.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class SuperAdmin implements OnInit {
  private authService = inject(Auth);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private groupRequestService = inject(GroupRequest);
  private groupDeletionRequestService = inject(GroupDeletionRequest);
  private auditLogService = inject(AuditLog);
  private groupService = inject(Group);

  currentUser: User | null = null;
  filterType = 'all';

  groupRequests: GroupRequestData[] = [];
  deletionRequests: GroupDeletionRequestData[] = [];
  auditLog: AuditLogEntryData[] = [];
  auditTypesList: string[] = ['all'];

  errorMessage = '';

  bannedUsers: BannedSystemUser[] = [];

  ngOnInit() {
    this.currentUser = this.authService.getCurrentUser();

    if(!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    if(!this.currentUser.isSuperAdmin) {
      this.router.navigate(['/dashboard']);
      return;
    }

    this.loadAll();
  }

  loadAll() {
    this.loadGroupRequests();
    this.loadDeletionRequests();
    this.loadAuditLog();
    this.loadAuditLogTypes();
    this.loadBannedUsers();
  }

  loadGroupRequests() {
    this.groupRequestService.list(this.currentUser!.id, 'pending').subscribe({
      next: (requests) => {
        this.groupRequests = requests;
        this.cdr.markForCheck();
      },
      error: (err) => this.showError(err)
    });
  }

  loadDeletionRequests() {
    this.groupDeletionRequestService.list(this.currentUser!.id, 'pending').subscribe({
      next: (requests) => {
        this.deletionRequests = requests;
        this.cdr.markForCheck();
      },
      error: (err) => this.showError(err)
    });
  }

  loadAuditLog() {
    const type = this.filterType === 'all' ? undefined : this.filterType;

    this.auditLogService.list(this.currentUser!.id, type).subscribe({
      next: (entries) => {
        this.auditLog = entries;
        this.cdr.markForCheck();
      },
      error: (err) => this.showError(err)
    });
  }

  loadAuditLogTypes() {
    this.auditLogService.listTypes(this.currentUser!.id).subscribe({
      next: (types) => {
        this.auditTypesList = ['all', ...types];
        this.cdr.markForCheck();
      }
    });
  }

  loadBannedUsers() {
    this.groupService.getBannedUsers(this.currentUser!.id).subscribe({
      next: (users) => {
        this.bannedUsers = users;
        this.cdr.markForCheck();
      },
      error: (err) => this.showError(err)
    });
  }

  onFilterChange() {
    this.loadAuditLog();
  }

  approveGroup(request: GroupRequestData) {
    this.groupRequestService.approve(request.id, this.currentUser!.id).subscribe({
      next: () => {
        this.loadGroupRequests();
        this.loadAuditLog();
        this.loadAuditLogTypes();
      },
      error: (err) => this.showError(err)
    });
  }

  rejectGroup(request: GroupRequestData) {
    const reason = prompt('Enter a reason for rejection');

    if(!reason) {
      return;
    }

    this.groupRequestService.reject(request.id, this.currentUser!.id).subscribe({
      next: () => {
        this.loadGroupRequests();
        this.loadAuditLog();
        this.loadAuditLogTypes();
      },
      error: (err) => this.showError(err)
    });
  }

  approveDeletion(request: GroupDeletionRequestData) {
    this.groupDeletionRequestService.approve(request.id, this.currentUser!.id).subscribe({
      next: () => {
        this.loadDeletionRequests();
        this.loadAuditLog();
        this.loadAuditLogTypes();
      },
      error: (err) => this.showError(err)
    });
  }

  rejectDeletion(request: GroupDeletionRequestData) {
    this.groupDeletionRequestService.reject(request.id, this.currentUser!.id).subscribe({
      next: () => {
        this.loadDeletionRequests();
        this.loadAuditLog();
        this.loadAuditLogTypes();
      },
      error: (err) => this.showError(err)
    });
  }

  private showError(err: any) {
    this.errorMessage = err.error?.error || 'Something went wrong';
    this.cdr.markForCheck();

    setTimeout(() => {
      this.errorMessage = '';
      this.cdr.markForCheck();
    }, 3000);
  }
}
