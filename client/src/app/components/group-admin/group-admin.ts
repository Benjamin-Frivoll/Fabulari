import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Auth, User } from '../../services/auth';
import { Group, GroupData } from '../../services/group';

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
  private cdr = inject(ChangeDetectorRef);

  currentUser: User | null = null;
  group: GroupData | null = null;

  //group settings
  groupName = '';
  groupDescription = '';
  groupAgeLimit = 0;
  groupColourTheme = '#3366cc'

  //mock data
  mockMembers = [
    { id: '1', name: 'user3@test.no', isAdmin: false} ,
    { id: '2', name: 'user66@test.no', isAdmin: true },
    { id: '3', name: 'user17@test.no', isAdmin: false },
    { id: '4', name: 'user19@test.no', isAdmin: false },
  ];

  mockChannelRequests = [
    { id: '1', name: 'channel5', reason: '' },
    { id: '2', name: 'channel7', reason: 'We want a gaming channel' },
    { id: '3', name: 'channel9', reason: '' },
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
      this.groupService.getGroup(groupId).subscribe(group => {
        this.group = group;
        this.groupName = group.name;
        this.groupDescription = group.description;
        this.groupAgeLimit = group.ageLimit;
        this.groupColourTheme = group.colourTheme;
        this.cdr.markForCheck();
      });
    }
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

  approveChannel(request: { id: string, name: string, reason: string }) {
    this.mockChannelRequests = this.mockChannelRequests.filter(r => r.id !== request.id);
  }

  rejectChannel(request: { id: string, name: string, reason: string }) {
    const reason = prompt('Enter a reason for rejection: ');
    if(reason) {
      this.mockChannelRequests = this.mockChannelRequests.filter(r => r.id !== request.id);
    }
  }

  saveSettings() {
    alert('Group settings saved!')
  }
}
