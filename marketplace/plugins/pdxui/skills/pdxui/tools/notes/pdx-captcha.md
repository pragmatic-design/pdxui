Use a named CaptchaProvider with mount(container, context) and a separate
accessible alternative. Load the SDK inside mount and return its cleanup.
Check context.signal.aborted after loading. Disable the SDK's own hidden input.
Call context.complete(response, remainingMilliseconds), context.expire() or
context.fail(). Each new activation revokes the previous response.

The browser's ready state only enables submission. Verify the response on the
server before writing. Never ship a server secret, persist the proof or log it.
The default name is captcha. Native forms include a single response field.
With pdx-form, keep the proof out of saved values and read getResponse() at
submit time. Stop if null. Call reset() after every attempt. See the permissions
guide for a provider and server example. Use createCaptcha() for a custom view.
