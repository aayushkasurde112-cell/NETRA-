import * as admin from 'firebase-admin';
import { onCall } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { recalculateRoutes } from './engine/routeOptimizer';
import { assignExit } from './engine/exitAllocation';
import type { Exit, UserLocation } from './engine/exitAllocation';

admin.initializeApp();

const db = admin.firestore();

export const assignExitCallable = onCall<{ userLocation: UserLocation; exits: Exit[] }>(async (request) => {
  const { userLocation, exits } = request.data;
  const result = assignExit(userLocation, exits);
  return { assignment: result };
});

export const recalculateRoutesCallable = onCall<{ userLocations: UserLocation[]; exits: Exit[] }>(async (request) => {
  const { userLocations, exits } = request.data;
  const result = recalculateRoutes(userLocations, exits);
  return result;
});

export const onUserLocationUpdated = onDocumentWritten('users/{userId}', async (event) => {
  const after = event.data?.after?.data();
  if (!after?.location) return;

  const snapshot = await db.collection('exits').get();
  const exits: Exit[] = snapshot.docs.map(doc => ({
    id: doc.id,
    name: doc.data().name,
    location: doc.data().location,
    capacity: doc.data().capacity,
  }));

  const userLocation: UserLocation = {
    userId: event.params.userId,
    location: after.location,
  };

  const assignment = assignExit(userLocation, exits);
  if (assignment) {
    await db.collection('assignments').add(assignment);
  }
});
