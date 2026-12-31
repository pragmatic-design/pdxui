# 9. A Save the Server Refuses

Give the form its save with `:save`: a function from the values to a promise. A rejection whose body names fields, as a 422's `{ errors: { email: ['…'] } }`, puts each message on its field; `pdx-submit` fires only once the save resolved. Here the server refuses any address at `example.com`. Press Tab and Enter from the summary to edit the address.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-block">
  <pdx-form summary="Check your address" :form="signup" :save="register" @pdx-submit="registered = $event.detail.values.email" @input="registered = ''" data-test="server-errors-form">
    <pdx-form-field :field="signup.email" label="Email" required data-test="server-errors-email">
      <pdx-input name="email" ::value="signup.email" type="email"></pdx-input>
    </pdx-form-field>
    <pdx-form-actions submitLabel="Register" resetLabel="none"></pdx-form-actions>
  </pdx-form>
  <output class="pdx-txt-small">{{ registered ? 'Registered ' + registered : '' }}</output>
</div>
```

```js
@form signup: {
  email: string { required, email }
};

let registered = $signal('');

// A stand-in for the API: it answers as a server's validation problem does, a 422 whose body
// names the field.
async function register(values) {
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (String(values.email).endsWith('@example.com')) {
    throw { status: 422, data: { errors: { Email: ['This address is already registered.'] } } };
  }
}
```
