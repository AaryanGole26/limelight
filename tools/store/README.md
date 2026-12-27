# The Microsoft Store version

`npm run build`, then `npm run store`. GitHub does the same on every push and keeps the package under **Limelight-store**.

## Identity
Partner Center gives the app its identity once its name is reserved: **Product management → Product identity**. Copy it to `identity.json`. These values are public, not secret.

| Partner Center | `identity.json` |
|---|---|
| Package/Identity/Name | `name` |
| Package/Identity/Publisher (starts with `CN=`) | `publisher` |
| Package/Properties/PublisherDisplayName | `publisherDisplayName` |
| The reserved name | `displayName` |

Until `name` and `publisher` are filled in, the package ends in `-test` and the Store won't take it.

## Version
The Store doesn't accept versions that start with 0, so the first number is raised by one: 0.9.4 becomes 1.9.4.0.

## Try it before uploading
1. Turn on **Developer Mode** in Windows Settings, and quit Limelight from the tray.
2. In PowerShell: `Add-AppxPackage -Register "<folder>\dist\Limelight-store\AppxManifest.xml"`
3. Open Limelight from the Start menu. To remove it, right-click it there and choose **Uninstall**. Then turn Developer Mode off.
