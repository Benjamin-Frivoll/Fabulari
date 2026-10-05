import { Routes } from '@angular/router';
import { Login } from './components/login/login';
import { Register } from './components/register/register';
import { Dashboard } from './components/dashboard/dashboard';
import { GroupCreate } from './components/group-create/group-create';
import { ChatRoom } from './components/chat-room/chat-room';
import { GroupAdmin } from './components/group-admin/group-admin';
import { SuperAdmin } from './components/super-admin/super-admin';
import { Profile } from './components/profile/profile';
import { authGuard, superAdminGuard, groupAdminGuard } from './guards/guards';

export const routes: Routes = [
    { path: 'login', component: Login },                    //public
    { path: 'register', component: Register },              //public
    { path: 'dashboard', component: Dashboard, canActivate: [authGuard] },
    { path: 'group-create', component: GroupCreate, canActivate: [authGuard] },
    { path: 'dashboard/group/:groupId/channel/:channelId', component: ChatRoom, canActivate: [authGuard] },
    { path: 'dashboard/group/:groupId/admin', component: GroupAdmin, canActivate: [authGuard, groupAdminGuard] },
    { path: 'superadmin', component: SuperAdmin, canActivate: [authGuard, superAdminGuard] },
    { path: 'profile', component: Profile, canActivate: [authGuard] },
    { path: '', redirectTo: 'login', pathMatch: 'full' },
    { path: '**', redirectTo: 'login' },
];