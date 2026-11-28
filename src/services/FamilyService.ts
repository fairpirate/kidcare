import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebaseDb } from '../config/firebase';
import type { Family, FamilyMember, FamilyRole, AuditEvent } from '../types/domain';
import { syncService } from './SyncService';
import { localStorageService } from './LocalStorageService';

const MEMBERS_KEY = 'family_members';
const AUDIT_KEY = 'audit_events';

export class FamilyService {
  async createFamily(name: string, ownerUid: string, ownerEmail: string, ownerName: string): Promise<{
    family: Family;
    ownerMember: FamilyMember;
  }> {
    const now = new Date().toISOString();
    const familyId = `fam_${Date.now()}`;
    const family: Family = {
      id: familyId,
      name: name.trim() || 'My Family',
      ownerId: ownerUid,
      createdAt: now,
      updatedAt: now,
    };

    const ownerMember: FamilyMember = {
      uid: ownerUid,
      familyId,
      email: ownerEmail,
      displayName: ownerName,
      role: 'owner',
      status: 'active',
      joinedAt: now,
    };

    const db = ownerUid.startsWith('demo-') ? null : getFirebaseDb();
    if (db) {
      await setDoc(doc(db, 'families', familyId), {
        ...family,
        serverCreatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'families', familyId, 'familyMembers', ownerUid), ownerMember);
    }

    this.saveMembersLocally([ownerMember]);
    this.logAudit(familyId, ownerUid, 'family_created', 'family', familyId);
    return { family, ownerMember };
  }

  getMembers(): FamilyMember[] {
    return localStorageService.get<FamilyMember[]>(MEMBERS_KEY, []);
  }

  saveMembersLocally(members: FamilyMember[]): void {
    localStorageService.set(MEMBERS_KEY, members);
  }

  async inviteCaregiver(
    familyId: string,
    actorUid: string,
    email: string,
    displayName: string,
    role: Exclude<FamilyRole, 'owner'>
  ): Promise<FamilyMember> {
    const memberId = `invite_${Date.now()}`;
    const newMember: FamilyMember = {
      uid: memberId,
      familyId,
      email: email.trim().toLowerCase(),
      displayName: displayName.trim() || email,
      role,
      status: 'invited',
      invitedBy: actorUid,
      joinedAt: new Date().toISOString(),
    };

    const members = [...this.getMembers(), newMember];
    this.saveMembersLocally(members);

    if (!familyId.startsWith('demo-')) {
      syncService.enqueue(`families/${familyId}/familyMembers`, memberId,
        newMember as unknown as Record<string, unknown>);
    }

    this.logAudit(familyId, actorUid, `invited_${role}`, 'familyMember', memberId);
    return newMember;
  }

  async revokeCaregiverAccess(familyId: string, actorUid: string, memberUid: string): Promise<FamilyMember[]> {
    const members = this.getMembers().map((member) =>
      member.uid === memberUid && member.role !== 'owner'
        ? { ...member, status: 'revoked' as const }
        : member
    );
    this.saveMembersLocally(members);

    const revoked = members.find((member) => member.uid === memberUid);
    if (revoked && !familyId.startsWith('demo-')) {
      syncService.enqueue(`families/${familyId}/familyMembers`, memberUid,
        revoked as unknown as Record<string, unknown>);
    }

    this.logAudit(familyId, actorUid, 'revoked_caregiver_access', 'familyMember', memberUid);
    return members;
  }

  canManageFamily(role: FamilyRole): boolean {
    return role === 'owner' || role === 'parent';
  }

  canWriteCareRecords(role: FamilyRole): boolean {
    return role === 'owner' || role === 'parent' || role === 'authorized_caregiver';
  }

  logAudit(
    familyId: string,
    actorUid: string,
    action: string,
    targetType: string,
    targetId?: string
  ): AuditEvent {
    const event: AuditEvent = {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      familyId,
      actorUid,
      action,
      targetType,
      targetId,
      timestamp: new Date().toISOString(),
    };
    const existing = localStorageService.get<AuditEvent[]>(AUDIT_KEY, []);
    localStorageService.set(AUDIT_KEY, [event, ...existing].slice(0, 100));
    return event;
  }

  getAuditLog(): AuditEvent[] {
    return localStorageService.get<AuditEvent[]>(AUDIT_KEY, []);
  }
}

export const familyService = new FamilyService();
