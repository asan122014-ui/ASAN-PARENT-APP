package com.asan.parent;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/** No broad contacts permission: Android grants read access only to the user's selected phone row. */
@CapacitorPlugin(name = "RiderContacts")
public class RiderContactsPlugin extends Plugin {
    private boolean picking;

    @PluginMethod
    public void pick(PluginCall call) {
        if (picking) { call.reject("A contact picker is already open."); return; }
        picking = true;
        Intent intent = new Intent(Intent.ACTION_PICK);
        intent.setType(Phone.CONTENT_TYPE);
        try { startActivityForResult(call, intent, "contactPicked"); }
        catch (Exception error) { picking = false; call.reject("Could not open contacts. Enter the details manually."); }
    }

    @ActivityCallback
    private void contactPicked(PluginCall call, ActivityResult result) {
        picking = false;
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject response = new JSObject(); response.put("cancelled", true); call.resolve(response); return;
        }
        Uri uri = result.getData().getData();
        String last = uri.getLastPathSegment();
        java.util.List<String> path = uri.getPathSegments();
        boolean phoneRow = (path.size() == 2 && "data".equals(path.get(0)))
                || (path.size() == 3 && "data".equals(path.get(0)) && "phones".equals(path.get(1)));
        if (!"content".equals(uri.getScheme()) || !ContactsContract.AUTHORITY.equals(uri.getAuthority()) || !phoneRow || last == null || !last.matches("[0-9]+")) {
            call.reject("The selected contact could not be read. Enter the details manually."); return;
        }
        // Never query an all-contacts URI or enumerate the address book.
        String[] projection = {Phone.DISPLAY_NAME, Phone.NUMBER};
        try (Cursor cursor = getContext().getContentResolver().query(uri, projection, null, null, null)) {
            if (cursor == null || !cursor.moveToFirst()) { call.reject("No selected phone number was returned."); return; }
            JSObject response = new JSObject();
            response.put("name", cursor.getString(cursor.getColumnIndexOrThrow(Phone.DISPLAY_NAME)));
            response.put("tel", cursor.getString(cursor.getColumnIndexOrThrow(Phone.NUMBER)));
            call.resolve(response);
        } catch (Exception error) { call.reject("Could not read the selected contact. Enter the details manually."); }
    }
}
