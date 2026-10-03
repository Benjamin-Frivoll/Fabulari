import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Auth, User } from '../../services/auth';
import { Group, GroupData } from '../../services/group';
import { ChannelRequest, ChannelRequestData } from '../../services/channel-request';
import { GroupJoinRequest, GroupJoinRequestData } from '../../services/group-join-request';
import { ChannelJoinRequest, ChannelJoinRequestData } from '../../services/channel-join-request';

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

  currentUser: User | null = null;
  group: GroupData | null = null;

  //group settings
  groupName = '';
  groupDescription = '';
  groupAgeLimit = 0;
  groupColourTheme = '#3366cc'

  //backend data
  channelRequests: ChannelRequestData[] = [];
  groupJoinRequests: GroupJoinRequestData[] = [];
  channelJoinRequests: ChannelJoinRequestData[] = [];

  errorMessage = '';

  //mock data
  mockMembers = [
    { id: '1', name: 'user3@test.no', isAdmin: false} ,
    { id: '2', name: 'user66@test.no', isAdmin: true },
    { id: '3', name: 'user17@test.no', isAdmin: false },
    { id: '4', name: 'user19@test.no', isAdmin: false },
  ];

  mockBannedUsers = [
    { id: '67', name: 'user67@test.no' },
    { id: '69', name: 'user69@test.no' },
  ];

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
          this.groupColourTheme = group.colourTheme;
          this.cdr.markForCheck();

          //is current user a group admin?
          if(!group.admins.some((a: any) => (a._id || a) === this.currentUser!.id)) {
            this.router.navigate(['/dashboard']);
            return;
          }

          this.loadChannelRequests();
          this.loadGroupJoinRequests();
          this.loadChannelJoinRequests();
        },
        error: (err) => this.showError(err)
      });
    }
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
        // endpoint returns requests across every group we admin, so keep this group's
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

  approveChannel(request: ChannelRequestData) {
    this.channelRequestService.approve(request.id, this.currentUser!.id).subscribe({
      next: () => this.loadChannelRequests(),
      error: (err) => this.showError(err)
    });
  }

  rejectChannel(request: ChannelRequestData) {
    const reason = prompt('Enter a reason for rejection');

    if(!reason) {
      return;
    }

    this.channelRequestService.reject(request.id, this.currentUser!.id).subscribe({
      next: () => this.loadChannelRequests(),
      error: (err) => this.showError(err)
    });
  }

  approveGroupJoin(request: GroupJoinRequestData) {
    this.groupJoinService.approve(request.id, this.currentUser!.id).subscribe({
      next: () => this.loadGroupJoinRequests(),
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

  promote(member: { id: string, name: string, isAdmin: boolean }) {
    member.isAdmin = true;
  }

  demote(member: { id: string, name: string, isAdmin: boolean }) {
    member.isAdmin = false;
  }

  ban(member: { id: string, name: string, isAdmin: boolean }) {
    this.mockMembers = this.mockMembers.filter(m => m.id !== member.id);
    this.mockBannedUsers.push({ id: member.id, name: member.name });
  }

  kick(member: { id: string, name: string, isAdmin: boolean }) {
    this.mockMembers = this.mockMembers.filter(m => m.id !== member.id);
  }

  saveSettings() {
    alert('Group settings saved!')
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