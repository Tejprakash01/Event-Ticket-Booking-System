describe('test environment', () => {
  it('runs in a DOM with jest-dom matchers', () => {
    document.body.innerHTML = '<p>ready</p>';
    expect(document.querySelector('p')).toHaveTextContent('ready');
  });
});
