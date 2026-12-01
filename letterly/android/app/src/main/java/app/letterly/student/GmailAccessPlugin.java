package app.letterly.student;

import android.content.Intent;
import android.content.IntentSender;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import java.util.Collections;

/**
 * Asks Google for read-only Gmail access and hands the short-lived access token to the web layer.
 * The token lives in memory only. After the first approval, Google gives a fresh token silently,
 * so the student is not asked every time the app opens.
 */
@CapacitorPlugin(name = "GmailAccess", requestCodes = { GmailAccessPlugin.REQUEST_CONSENT })
public class GmailAccessPlugin extends Plugin {

    static final int REQUEST_CONSENT = 9417;
    private static final String GMAIL_READONLY = "https://www.googleapis.com/auth/gmail.readonly";

    /** authorize({ interactive }) -> { accessToken } | { needsConsent: true } */
    @PluginMethod
    public void authorize(PluginCall call) {
        final boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", true));
        AuthorizationRequest request = AuthorizationRequest.builder()
            .setRequestedScopes(Collections.singletonList(new Scope(GMAIL_READONLY)))
            .build();

        Identity.getAuthorizationClient(getActivity())
            .authorize(request)
            .addOnSuccessListener(result -> {
                if (result.hasResolution()) {
                    if (!interactive) {
                        JSObject out = new JSObject();
                        out.put("needsConsent", true);
                        call.resolve(out);
                        return;
                    }
                    try {
                        bridge.saveCall(call);
                        savedCallId = call.getCallbackId();
                        IntentSender sender = result.getPendingIntent().getIntentSender();
                        getActivity().startIntentSenderForResult(sender, REQUEST_CONSENT, null, 0, 0, 0, null);
                    } catch (IntentSender.SendIntentException e) {
                        call.reject("Couldn't open Google's approval screen.", "consent_failed");
                    }
                } else {
                    resolveWith(call, result);
                }
            })
            .addOnFailureListener(e -> call.reject(String.valueOf(e.getMessage()), "authorize_failed"));
    }

    @Override
    protected void handleOnActivityResult(int requestCode, int resultCode, Intent data) {
        super.handleOnActivityResult(requestCode, resultCode, data);
        if (requestCode != REQUEST_CONSENT) return;
        PluginCall call = bridge.getSavedCall(getSavedCallId());
        if (call == null) return;
        bridge.releaseCall(call);
        if (data == null) {
            call.reject("Gmail access wasn't approved.", "cancelled");
            return;
        }
        try {
            AuthorizationResult result = Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(data);
            resolveWith(call, result);
        } catch (ApiException e) {
            call.reject("Gmail access wasn't approved.", e.getStatusCode() == 16 ? "cancelled" : "authorize_failed");
        }
    }

    private String savedCallId;

    private String getSavedCallId() { return savedCallId; }

    private void resolveWith(PluginCall call, AuthorizationResult result) {
        String token = result.getAccessToken();
        if (token == null) {
            call.reject("Google didn't return Gmail access.", "no_token");
            return;
        }
        JSObject out = new JSObject();
        out.put("accessToken", token);
        call.resolve(out);
    }
}
