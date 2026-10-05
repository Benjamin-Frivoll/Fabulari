import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Auth, User } from '../../services/auth';
import { Group, GroupData, GroupMember, BannedUser } from '../../services/group';
import { ChannelRequest, ChannelRequestData } from '../../services/channel-request';
import { GroupJoinRequest, GroupJoinRequestData } from '../../services/group-join-request';
import { ChannelJoinRequest, ChannelJoinRequestData } from '../../services/channel-join-request';
import { GroupDeletionRequest } from '../../services/group-deletion-request';
import { UserReport, UserReportData } from '../../services/user-report';

@Component({
  selector: 'app-group-admin',
  imports: [FormsModule, RouterLink],
  templateUrl: './group-admin.html',
  styleUrl: './group-admin.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class GroupAdmin implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(Auth);
  private groupService = inject(Group);
  private channelRequestService = inject(ChannelRequest);
  private groupJoinService = inject(GroupJoinRequest);
  private channelJoinService = inject(ChannelJoinRequest);
  private cdr = inject(ChangeDetectorRef);
  private groupDeletionService = inject(GroupDeletionRequest);
  private reportService = inject(UserReport);

  currentUser: User | null = null;
  group: GroupData | null = null;

  //group settings
  groupName = '';
  groupDescription = '';
  groupAgeLimit = 0;
  groupColourTheme = '#3366cc';

  //backend data
  channelRequests: ChannelRequestData[] = [];
  groupJoinRequests: GroupJoinRequestData[] = [];
  channelJoinRequests: ChannelJoinRequestData[] = [];
  members: GroupMember[] = [];
  banned: BannedUser[] = [];
  userReports: UserReportData[] = [];

  errorMessage = '';
  successMessage = '';

  ngOnInit() {
    this.currentUser = this.authService.getCurrentUser();

    if(!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    const groupId = this.route.snapshot.paramMap.get('groupId');

    if(groupId) {
      this.groupService.getGroup(groupId).subscribe({
        next: group => {
          this.group = group;
          this.groupName = group.name;
          this.groupDescription = group.description;
          this.groupAgeLimit = group.ageLimit;
          this.groupColourTheme = group.colourTheme || '#3366cc';
          this.cdr.markForCheck();

          //is current user a group admin?
          if(!group.admins.some((a: any) => (a._id || a) === this.currentUser!.id)) {
            this.router.navigate(['/dashboard']);
            return;
          }

          this.loadMembers();
          this.loadChannelRequests();
          this.loadGroupJoinRequests();
          this.loadChannelJoinRequests();
          this.loadUserReports();
        },
        error: (err) => this.showError(err)
      });
    }
  }

  loadMembers() {
    if(!this.group) {
      return;
    }

    this.groupService.getMembers(this.group.id, this.currentUser!.id).subscribe({
      next: (res) => {
        this.members = res.members;
        this.banned = res.banned;
        this.cdr.markForCheck();
      },
      error: (err) => this.showError(err)
    });
  }

  loadChannelRequests() {
    if(!this.group) {
      return;
    }

    this.channelRequestService.list(this.currentUser!.id, this.group.id, 'pending').subscribe({
      next: (requests) => {
        this.channelRequests = requests;
        this.cdr.markForCheck();
      },
      error: (err) => this.showError(err)
    });
  }

  loadGroupJoinRequests() {
    if(!this.group) {
      return;
    }

    this.groupJoinService.list(this.currentUser!.id, 'pending').subscribe({
      next: (requests) => {
        this.groupJoinRequests = requests.filter(r => (r.groupId?.id || r.groupId) === this.group!.id);
        this.cdr.markForCheck();
      },
      error: (err) => this.showError(err)
    });
  }

  loadChannelJoinRequests() {
    if(!this.group) {
      return;
    }

    this.channelJoinService.list(this.currentUser!.id, this.group.id, 'pending').subscribe({
      next: (requests) => {
        this.channelJoinRequests = requests;
        this.cdr.markForCheck();
      },
      error: (err) => this.showError(err)
    });
  }

  loadUserReports() {
    if(!this.group) {
      return;
    }

    this.reportService.list(this.currentUser!.id, this.group.id, 'pending').subscribe({
      next: (reports) => {
        this.userReports = reports;
        this.cdr.markForCheck();
      },
      error: (err) => this.showError(err)
    });
  }

  approveChannel(request: ChannelRequestData) {
    this.channelRequestService.approve(request.id, this.currentUser!.id).subscribe({
      next: () => this.loadChannelRequests(),
      error: (err) => this.showError(err)
    });
  }

  rejectChannel(request: ChannelRequestData) {
    this.channelRequestService.reject(request.id, this.currentUser!.id).subscribe({
      next: () => this.loadChannelRequests(),
      error: (err) => this.showError(err)
    });
  }

  approveGroupJoin(request: GroupJoinRequestData) {
    this.groupJoinService.approve(request.id, this.currentUser!.id).subscribe({
      next: () => { this.loadGroupJoinRequests(); this.loadMembers(); },
      error: (err) => this.showError(err)
    });
  }

  rejectGroupJoin(request: GroupJoinRequestData) {
    this.groupJoinService.reject(request.id, this.currentUser!.id).subscribe({
      next: () => this.loadGroupJoinRequests(),
      error: (err) => this.showError(err)
    });
  }

  approveChannelJoin(request: ChannelJoinRequestData) {
    this.channelJoinService.approve(request.id, this.currentUser!.id).subscribe({
      next: () => this.loadChannelJoinRequests(),
      error: (err) => this.showError(err)
    });
  }

  rejectChannelJoin(request: ChannelJoinRequestData) {
    this.channelJoinService.reject(request.id, this.currentUser!.id).subscribe({
      next: () => this.loadChannelJoinRequests(),
      error: (err) => this.showError(err)
    });
  }

  promote(member: GroupMember) {
    this.groupService.promote(this.group!.id, this.currentUser!.id, member.id).subscribe({
      next: () => { this.showSuccess(`${member.email} promoted to admin`); this.loadMembers(); },
      error: (err) => this.showError(err)
    });
  }

  demote(member: GroupMember) {
    this.groupService.demote(this.group!.id, this.currentUser!.id, member.id).subscribe({
      next: () => { this.showSuccess(`${member.email} demoted to member`); this.loadMembers(); },
      error: (err) => this.showError(err)
    });
  }

  kick(member: GroupMember) {
    this.groupService.kick(this.group!.id, this.currentUser!.id, member.id).subscribe({
      next: () => { this.showSuccess(`${member.email} kicked from the group`); this.loadMembers(); },
      error: (err) => this.showError(err)
    });
  }

  ban(member: GroupMember) {
    this.groupService.ban(this.group!.id, this.currentUser!.id, member.id).subscribe({
      next: () => { this.showSuccess(`${member.email} banned from the group`); this.loadMembers(); },
      error: (err) => this.showError(err)
    });
  }

  approveReport(report: UserReportData) {
    this.reportService.approve(report.id, this.currentUser!.id).subscribe({
      next: () => { this.showSuccess('Report approved'); this.loadUserReports(); this.loadMembers(); },
      error: (err) => this.showError(err)
    });
  }

  rejectReport(report: UserReportData) {
    this.reportService.reject(report.id, this.currentUser!.id).subscribe({
      next: () => { this.showSuccess('Report rejected'); this.loadUserReports(); },
      error: (err) => this.showError(err)
    });
  }

  requestDeletion() {
    if(!this.group) {
      return;
    }

    if(!confirm(`Request deletion of "${this.group.name}"? A super admin must approve it.`)) {
      return;
    }

    const reason = prompt('Reason for deletion (optional)') || '';

    this.groupDeletionService.create(this.group.id, this.currentUser!.id, reason).subscribe({
      next: () => this.showSuccess('Deletion request sent to super admin'),
      error: (err) => this.showError(err)
    });
  }

  unban(user: BannedUser) {
    this.groupService.unban(this.group!.id, this.currentUser!.id, user.id).subscribe({
      next: () => { this.showSuccess(`${user.email} unbanned`); this.loadMembers(); },
      error: (err) => this.showError(err)
    });
  }

  saveSettings() {
    if(!this.group) {
      return;
    }

    this.groupService.updateSettings(this.group.id, this.currentUser!.id, {
      name: this.groupName,
      description: this.groupDescription,
      ageLimit: this.groupAgeLimit,
      colourTheme: this.groupColourTheme
    }).subscribe({
      next: (updated) => {
        this.group = updated;
        this.successMessage = 'Group settings saved';
        this.cdr.markForCheck();
        setTimeout(() => { this.successMessage = ''; this.cdr.markForCheck(); }, 2500);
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

  private showSuccess(msg: string) {
    this.successMessage = msg;
    this.cdr.markForCheck();
    setTimeout(() => { this.successMessage = ''; this.cdr.markForCheck(); }, 2500);
  }
}