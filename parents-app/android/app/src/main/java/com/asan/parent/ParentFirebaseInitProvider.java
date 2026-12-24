package com.asan.parent;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.util.Log;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;

/** Initializes the default Firebase app before services, without resource lookup. */
public final class ParentFirebaseInitProvider extends ContentProvider {
    @Override public boolean onCreate() {
        Context context = getContext();
        if (context == null || !"com.asan.parent".equals(context.getPackageName())) {
            throw new IllegalStateException("Parent Firebase context mismatch");
        }

        FirebaseOptions.Builder options = new FirebaseOptions.Builder()
                .setApiKey(BuildConfig.ASAN_FIREBASE_API_KEY)
                .setApplicationId(BuildConfig.ASAN_FIREBASE_APPLICATION_ID)
                .setProjectId(BuildConfig.ASAN_FIREBASE_PROJECT_ID)
                .setGcmSenderId(BuildConfig.ASAN_FIREBASE_SENDER_ID);
        if (!BuildConfig.ASAN_FIREBASE_STORAGE_BUCKET.isEmpty()) {
            options.setStorageBucket(BuildConfig.ASAN_FIREBASE_STORAGE_BUCKET);
        }
        if (!BuildConfig.ASAN_FIREBASE_DATABASE_URL.isEmpty()) {
            options.setDatabaseUrl(BuildConfig.ASAN_FIREBASE_DATABASE_URL);
        }
        FirebaseOptions expected = options.build();
        FirebaseApp app;
        try {
            app = FirebaseApp.getInstance();
        } catch (IllegalStateException notInitialized) {
            app = FirebaseApp.initializeApp(context, expected);
        }
        if (!expected.equals(app.getOptions())) {
            throw new IllegalStateException("Parent Firebase default configuration mismatch");
        }
        Log.i("ASANParentFirebase", "Pinned Parent Firebase configuration initialized");
        return false;
    }

    @Override public Cursor query(Uri uri, String[] projection, String selection,
            String[] selectionArgs, String sortOrder) { return null; }
    @Override public String getType(Uri uri) { return null; }
    @Override public Uri insert(Uri uri, ContentValues values) { return null; }
    @Override public int delete(Uri uri, String selection, String[] selectionArgs) { return 0; }
    @Override public int update(Uri uri, ContentValues values,
            String selection, String[] selectionArgs) { return 0; }
}
