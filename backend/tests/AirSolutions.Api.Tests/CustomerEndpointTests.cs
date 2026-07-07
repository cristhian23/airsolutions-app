using AirSolutions.Application.Contracts;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace AirSolutions.Api.Tests;

public class CustomerEndpointTests : IClassFixture<TestApplicationFactory>
{
    private static readonly WebApplicationFactoryClientOptions ClientOptions = new()
    {
        AllowAutoRedirect = false,
        HandleCookies = true,
    };

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly TestApplicationFactory _factory;

    public CustomerEndpointTests(TestApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Admin_can_create_customer_with_map_link()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        var createResponse = await client.PostAsJsonAsync("/api/customers", new
        {
            name = "Cliente con mapa",
            phone = "809-555-3333",
            mapLink = "https://maps.google.com/?q=18.4861,-69.9312"
        });
        var createBody = await createResponse.Content.ReadAsStringAsync();

        createResponse.StatusCode.Should().Be(HttpStatusCode.Created, createBody);
        var created = JsonSerializer.Deserialize<CustomerResponse>(createBody, JsonOptions);

        created.Should().NotBeNull();
        created!.Name.Should().Be("Cliente con mapa");
        created.Phone.Should().Be("809-555-3333");
        created.MapLink.Should().Be("https://maps.google.com/?q=18.4861,-69.9312");
    }

    [Fact]
    public async Task Admin_can_update_customer_map_link_and_get_it_back_in_list()
    {
        var client = _factory.CreateClient(ClientOptions);
        await LoginAsAdminAsync(client);

        var customersResponse = await client.GetAsync("/api/customers");
        var customersBody = await customersResponse.Content.ReadAsStringAsync();
        customersResponse.StatusCode.Should().Be(HttpStatusCode.OK, customersBody);
        var customers = JsonSerializer.Deserialize<List<CustomerResponse>>(customersBody, JsonOptions);
        var existingCustomer = customers!.First();

        var updateResponse = await client.PutAsJsonAsync($"/api/customers/{existingCustomer.Id}", new
        {
            name = existingCustomer.Name,
            phone = existingCustomer.Phone,
            mapLink = "https://www.google.com/maps/place/Santo+Domingo"
        });
        var updateBody = await updateResponse.Content.ReadAsStringAsync();
        updateResponse.StatusCode.Should().Be(HttpStatusCode.OK, updateBody);

        var refreshedResponse = await client.GetAsync("/api/customers");
        var refreshedBody = await refreshedResponse.Content.ReadAsStringAsync();
        refreshedResponse.StatusCode.Should().Be(HttpStatusCode.OK, refreshedBody);
        var refreshedCustomers = JsonSerializer.Deserialize<List<CustomerResponse>>(refreshedBody, JsonOptions);
        var updatedCustomer = refreshedCustomers!.Single(x => x.Id == existingCustomer.Id);

        updatedCustomer.MapLink.Should().Be("https://www.google.com/maps/place/Santo+Domingo");
    }

    private static async Task LoginAsAdminAsync(HttpClient client)
    {
        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("airsolutions", "admin", "admin1234"));
        var loginBody = await loginResponse.Content.ReadAsStringAsync();
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK, loginBody);
    }
}
